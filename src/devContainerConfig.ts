import * as fs from 'fs/promises';
import * as path from 'path';
import * as yaml from 'yaml';

export interface DevContainerConfiguration {
    name?: string;
    image?: string;
    build?: {
        dockerfile?: string;
        deffile?: string;  // Apptainer definition file
        context?: string;
        args?: Record<string, string>;
    };
    features?: Record<string, any>;
    customizations?: {
        vscode?: {
            extensions?: string[];
            settings?: Record<string, any>;
        };
    };
    forwardPorts?: number[];
    postCreateCommand?: string | string[];
    postStartCommand?: string | string[];
    mounts?: Array<string | {
        type: string;
        source: string;
        target: string;
    }>;
    remoteUser?: string;
    workspaceFolder?: string;
    workspaceMount?: string;
}

export class DevContainerConfig {
    private workspaceRoot: string;
    private configPaths: string[];

    constructor(workspaceRoot: string) {
        this.workspaceRoot = workspaceRoot;
        this.configPaths = [
            path.join(workspaceRoot, '.devcontainer', 'devcontainer.json'),
            path.join(workspaceRoot, '.devcontainer.json')
        ];
    }

    async exists(): Promise<boolean> {
        for (const configPath of this.configPaths) {
            try {
                await fs.access(configPath);
                return true;
            } catch {
                continue;
            }
        }
        return false;
    }

    getConfigPath(): string {
        // Prefer .devcontainer/devcontainer.json
        return this.configPaths[0];
    }

    async load(): Promise<DevContainerConfiguration> {
        for (const configPath of this.configPaths) {
            try {
                const content = await fs.readFile(configPath, 'utf-8');
                // Remove comments from JSON (simple approach)
                const jsonContent = content
                    .split('\n')
                    .filter(line => !line.trim().startsWith('//'))
                    .join('\n');
                return JSON.parse(jsonContent);
            } catch (error) {
                continue;
            }
        }
        throw new Error('Dev container configuration not found');
    }

    async create(image: string): Promise<void> {
        const configDir = path.dirname(this.configPaths[0]);

        // Create .devcontainer directory if it doesn't exist
        try {
            await fs.mkdir(configDir, { recursive: true });
        } catch (error) {
            // Directory might already exist
        }

        const config: DevContainerConfiguration = {
            name: path.basename(this.workspaceRoot),
            image: image,
            customizations: {
                vscode: {
                    extensions: [],
                    settings: {}
                }
            },
            forwardPorts: [],
            remoteUser: "root",
            workspaceFolder: "/workspace",
            postCreateCommand: "echo 'Container created successfully!'"
        };

        const content = JSON.stringify(config, null, 2);
        await fs.writeFile(this.configPaths[0], content, 'utf-8');
    }

    async update(config: DevContainerConfiguration): Promise<void> {
        const configPath = await this.findExistingConfig();
        const content = JSON.stringify(config, null, 2);
        await fs.writeFile(configPath, content, 'utf-8');
    }

    private async findExistingConfig(): Promise<string> {
        for (const configPath of this.configPaths) {
            try {
                await fs.access(configPath);
                return configPath;
            } catch {
                continue;
            }
        }
        throw new Error('Dev container configuration not found');
    }
}
