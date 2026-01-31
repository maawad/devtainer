import * as child_process from 'child_process';
import { promisify } from 'util';
import * as path from 'path';
import * as fs from 'fs/promises';
import * as vscode from 'vscode';
import { DevContainerConfiguration } from './devContainerConfig';
import { OutputChannelLogger } from './logger';
import { RemoteContext } from './remoteContext';

const exec = promisify(child_process.exec);

export class ApptainerManager {
    private logger: OutputChannelLogger;
    private apptainerPath: string;

    constructor(logger: OutputChannelLogger) {
        this.logger = logger;
        this.updateApptainerPath();
    }

    private updateApptainerPath() {
        const config = vscode.workspace.getConfiguration('devtainer');
        
        // Use remote-specific path if we're in Remote-SSH and it's configured
        if (RemoteContext.isRemoteSSH()) {
            const remotePath = config.get<string>('remoteApptainerPath', '');
            if (remotePath) {
                this.apptainerPath = remotePath;
                this.logger.info(`Using remote Apptainer path: ${remotePath}`);
                return;
            }
        }
        
        // Fall back to standard path
        this.apptainerPath = config.get('apptainerPath', 'apptainer');
    }

    async checkApptainerInstalled(): Promise<boolean> {
        const remoteInfo = RemoteContext.isRemoteSSH() ? ' on remote host' : '';
        
        try {
            // Try apptainer first
            const { stdout } = await exec(`${this.apptainerPath} --version`);
            this.logger.info(`Found Apptainer${remoteInfo}: ${this.apptainerPath}`);
            this.logger.info(`Version: ${stdout.trim()}`);
            return true;
        } catch {
            // Try singularity as fallback
            try {
                const { stdout } = await exec('singularity --version');
                this.apptainerPath = 'singularity';
                this.logger.info(`Found Singularity (fallback)${remoteInfo}`);
                this.logger.info(`Version: ${stdout.trim()}`);
                return true;
            } catch {
                this.logger.error(`Neither Apptainer nor Singularity found in PATH${remoteInfo}`);
                return false;
            }
        }
    }

    async buildOrPullImage(workspaceRoot: string, config: DevContainerConfiguration): Promise<string> {
        const containerName = this.getContainerName(workspaceRoot, config);
        const containerPath = path.join(workspaceRoot, '.devcontainer', `${containerName}.sif`);

        // Create .devcontainer directory if it doesn't exist
        const devcontainerDir = path.dirname(containerPath);
        await fs.mkdir(devcontainerDir, { recursive: true });

        // Check if container already exists
        try {
            await fs.access(containerPath);
            this.logger.info(`Container image already exists: ${containerPath}`);
            return containerPath;
        } catch {
            // Container doesn't exist, need to build/pull
        }

        if (config.image) {
            // Pull from registry
            this.logger.info(`Pulling image: ${config.image}`);
            await this.pullImage(config.image, containerPath);
        } else if (config.build?.deffile) {
            // Build from Apptainer definition file (preferred for Apptainer)
            this.logger.info(`Building from Apptainer definition file: ${config.build.deffile}`);
            await this.buildFromDefFile(workspaceRoot, config.build, containerPath);
        } else if (config.build?.dockerfile) {
            // Build from Dockerfile
            this.logger.info(`Building from Dockerfile: ${config.build.dockerfile}`);
            await this.buildFromDockerfile(workspaceRoot, config.build, containerPath);
        } else {
            throw new Error('No image or build configuration specified in devcontainer.json');
        }

        return containerPath;
    }

    async pullImage(imageUri: string, outputPath: string): Promise<void> {
        try {
            const cmd = `${this.apptainerPath} pull --force "${outputPath}" "${imageUri}"`;
            this.logger.info(`Executing: ${cmd}`);
            const { stdout, stderr } = await exec(cmd, { maxBuffer: 10 * 1024 * 1024 });

            if (stdout) {
                this.logger.info(stdout);
            }
            if (stderr) {
                this.logger.warn(stderr);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.error(`Failed to pull image: ${errorMessage}`);
            throw new Error(`Failed to pull image: ${errorMessage}`);
        }
    }

    async buildFromDefFile(workspaceRoot: string, buildConfig: any, outputPath: string): Promise<void> {
        const context = buildConfig.context ? path.join(workspaceRoot, buildConfig.context) : workspaceRoot;
        const deffile = buildConfig.deffile ? path.join(context, buildConfig.deffile) : path.join(context, 'apptainer.def');

        try {
            // Check if fakeroot is enabled in settings
            const enableFakeroot = vscode.workspace.getConfiguration('devtainer').get('enableFakeroot', false);

            let cmd = `${this.apptainerPath} build`;

            if (enableFakeroot) {
                cmd += ' --fakeroot';
            }

            cmd += ` --force "${outputPath}" "${deffile}"`;

            // Add build args if specified (using --build-arg for Apptainer 1.1+)
            if (buildConfig.args) {
                for (const [key, value] of Object.entries(buildConfig.args)) {
                    cmd += ` --build-arg ${key}="${value}"`;
                }
            }

            this.logger.info(`Executing: ${cmd}`);
            const { stdout, stderr } = await exec(cmd, {
                cwd: context,
                maxBuffer: 10 * 1024 * 1024
            });

            if (stdout) {
                this.logger.info(stdout);
            }
            if (stderr) {
                this.logger.warn(stderr);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.error(`Failed to build from definition file: ${errorMessage}`);
            throw new Error(`Failed to build from definition file: ${errorMessage}`);
        }
    }

    async buildFromDockerfile(workspaceRoot: string, buildConfig: any, outputPath: string): Promise<void> {
        const context = buildConfig.context ? path.join(workspaceRoot, buildConfig.context) : workspaceRoot;
        const dockerfile = buildConfig.dockerfile ? path.join(context, buildConfig.dockerfile) : path.join(context, 'Dockerfile');

        try {
            let cmd = `${this.apptainerPath} build --force "${outputPath}" "${dockerfile}"`;

            // Add build args if specified
            if (buildConfig.args) {
                for (const [key, value] of Object.entries(buildConfig.args)) {
                    cmd += ` --build-arg ${key}="${value}"`;
                }
            }

            this.logger.info(`Executing: ${cmd}`);
            const { stdout, stderr } = await exec(cmd, {
                cwd: context,
                maxBuffer: 10 * 1024 * 1024
            });

            if (stdout) {
                this.logger.info(stdout);
            }
            if (stderr) {
                this.logger.warn(stderr);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.error(`Failed to build from Dockerfile: ${errorMessage}`);
            throw new Error(`Failed to build from Dockerfile: ${errorMessage}`);
        }
    }

    async startContainer(containerPath: string, workspaceRoot: string, config: DevContainerConfiguration): Promise<void> {
        // For now, this is a placeholder
        // In a full implementation, this would:
        // 1. Create an overlay filesystem for writable layer
        // 2. Start the container with appropriate bind mounts
        // 3. Execute postCreateCommand if specified
        // 4. Set up VS Code server inside the container

        this.logger.info(`Container ready at: ${containerPath}`);
        this.logger.info('Note: Full container execution with VS Code server integration is not yet implemented');
        this.logger.info('This requires VS Code Remote extension API which is currently being developed');

        // Execute postCreateCommand if specified (outside container for now)
        if (config.postCreateCommand) {
            await this.executePostCreateCommand(config.postCreateCommand, workspaceRoot);
        }
    }

    async rebuildContainer(workspaceRoot: string, config: DevContainerConfiguration): Promise<void> {
        const containerName = this.getContainerName(workspaceRoot, config);
        const containerPath = path.join(workspaceRoot, '.devcontainer', `${containerName}.sif`);

        // Remove existing container
        try {
            await fs.unlink(containerPath);
            this.logger.info(`Removed existing container: ${containerPath}`);
        } catch {
            // Container might not exist
        }

        // Rebuild
        await this.buildOrPullImage(workspaceRoot, config);
    }

    private async executePostCreateCommand(command: string | string[], cwd: string): Promise<void> {
        const cmd = Array.isArray(command) ? command.join(' && ') : command;

        try {
            this.logger.info(`Executing postCreateCommand: ${cmd}`);
            const { stdout, stderr } = await exec(cmd, { cwd, maxBuffer: 10 * 1024 * 1024 });

            if (stdout) {
                this.logger.info(`postCreateCommand output: ${stdout}`);
            }
            if (stderr) {
                this.logger.warn(`postCreateCommand stderr: ${stderr}`);
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            this.logger.error(`postCreateCommand failed: ${errorMessage}`);
            // Don't throw - postCreateCommand failure shouldn't stop container creation
        }
    }

    private getContainerName(workspaceRoot: string, config: DevContainerConfiguration): string {
        const folderName = path.basename(workspaceRoot);
        const configName = config.name || folderName;
        return configName.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    }
}
