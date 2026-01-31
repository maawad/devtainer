import * as vscode from 'vscode';
import { ApptainerManager } from './apptainerManager';
import { DevContainerConfig } from './devContainerConfig';
import { OutputChannelLogger } from './logger';
import { RemoteContext } from './remoteContext';

let apptainerManager: ApptainerManager;
let outputLogger: OutputChannelLogger;

export function activate(context: vscode.ExtensionContext) {
    console.log('Devtainer extension is now active!');

    // Initialize output channel for logging
    outputLogger = new OutputChannelLogger('Devtainer');
    outputLogger.info('Devtainer extension activated');
    
    // Log remote context information
    outputLogger.info(`Environment: ${RemoteContext.getRemoteInfo()}`);
    if (RemoteContext.isRemoteSSH()) {
        outputLogger.info('Running in Remote-SSH mode - Apptainer commands will execute on remote host');
    }

    // Initialize Apptainer manager
    apptainerManager = new ApptainerManager(outputLogger);

    // Check if Apptainer is available
    apptainerManager.checkApptainerInstalled().then(installed => {
        if (!installed) {
            const remoteContext = RemoteContext.isRemoteSSH() ? ' on remote host' : '';
            const message = `Apptainer/Singularity not found${remoteContext}. Please install Apptainer to use this extension.`;
            
            vscode.window.showWarningMessage(
                message,
                'Installation Guide'
            ).then(selection => {
                if (selection === 'Installation Guide') {
                    vscode.env.openExternal(vscode.Uri.parse('https://apptainer.org/docs/admin/main/installation.html'));
                }
            });
        } else {
            const remoteContext = RemoteContext.isRemoteSSH() ? ' on remote host' : '';
            outputLogger.info(`Apptainer/Singularity detected${remoteContext}`);
            checkForDevContainer();
        }
    });

    // Register commands
    context.subscriptions.push(
        vscode.commands.registerCommand('devtainer.openInContainer', openInContainer),
        vscode.commands.registerCommand('devtainer.rebuildContainer', rebuildContainer),
        vscode.commands.registerCommand('devtainer.attachToContainer', attachToContainer),
        vscode.commands.registerCommand('devtainer.createDevContainer', createDevContainer),
        vscode.commands.registerCommand('devtainer.showLogs', showLogs)
    );
}

async function checkForDevContainer() {
    if (!vscode.workspace.workspaceFolders) {
        return;
    }

    const workspaceRoot = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const config = new DevContainerConfig(workspaceRoot);

    if (await config.exists()) {
        const response = await vscode.window.showInformationMessage(
            'Dev container configuration detected. Open in Apptainer container?',
            'Open in Container',
            'Not Now'
        );

        if (response === 'Open in Container') {
            await openInContainer();
        }
    }
}

async function openInContainer() {
    outputLogger.info('Opening folder in Apptainer container...');

    if (!vscode.workspace.workspaceFolders) {
        vscode.window.showErrorMessage('No workspace folder open');
        return;
    }

    const workspaceRoot = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const config = new DevContainerConfig(workspaceRoot);

    try {
        if (!await config.exists()) {
            const create = await vscode.window.showWarningMessage(
                'No dev container configuration found. Create one?',
                'Create Configuration',
                'Cancel'
            );

            if (create === 'Create Configuration') {
                await createDevContainer();
            }
            return;
        }

        const devContainerConfig = await config.load();
        outputLogger.info(`Loaded dev container config: ${JSON.stringify(devContainerConfig, null, 2)}`);

        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Starting Apptainer container...',
            cancellable: false
        }, async (progress) => {
            progress.report({ message: 'Building/pulling image...' });

            const containerName = await apptainerManager.buildOrPullImage(workspaceRoot, devContainerConfig);

            progress.report({ message: 'Starting container...' });
            await apptainerManager.startContainer(containerName, workspaceRoot, devContainerConfig);

            vscode.window.showInformationMessage('Successfully opened in Apptainer container!');
        });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        outputLogger.error(`Failed to open in container: ${errorMessage}`);
        vscode.window.showErrorMessage(`Failed to open in container: ${errorMessage}`);
    }
}

async function rebuildContainer() {
    outputLogger.info('Rebuilding Apptainer container...');

    if (!vscode.workspace.workspaceFolders) {
        vscode.window.showErrorMessage('No workspace folder open');
        return;
    }

    const workspaceRoot = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const config = new DevContainerConfig(workspaceRoot);

    try {
        if (!await config.exists()) {
            vscode.window.showErrorMessage('No dev container configuration found');
            return;
        }

        const devContainerConfig = await config.load();

        await vscode.window.withProgress({
            location: vscode.ProgressLocation.Notification,
            title: 'Rebuilding Apptainer container...',
            cancellable: false
        }, async (progress) => {
            progress.report({ message: 'Building container...' });
            await apptainerManager.rebuildContainer(workspaceRoot, devContainerConfig);
            vscode.window.showInformationMessage('Container rebuilt successfully!');
        });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        outputLogger.error(`Failed to rebuild container: ${errorMessage}`);
        vscode.window.showErrorMessage(`Failed to rebuild container: ${errorMessage}`);
    }
}

async function attachToContainer() {
    outputLogger.info('Attaching to running Apptainer container...');
    vscode.window.showInformationMessage('Attach to container functionality coming soon!');
}

async function createDevContainer() {
    outputLogger.info('Creating dev container configuration...');

    if (!vscode.workspace.workspaceFolders) {
        vscode.window.showErrorMessage('No workspace folder open');
        return;
    }

    const workspaceRoot = vscode.workspace.workspaceFolders[0].uri.fsPath;
    const config = new DevContainerConfig(workspaceRoot);

    if (await config.exists()) {
        const overwrite = await vscode.window.showWarningMessage(
            'Dev container configuration already exists. Overwrite?',
            'Overwrite',
            'Cancel'
        );

        if (overwrite !== 'Overwrite') {
            return;
        }
    }

    // Show quick pick for common templates
    const templates = [
        { label: 'Ubuntu 22.04', image: 'docker://ubuntu:22.04' },
        { label: 'Ubuntu 20.04', image: 'docker://ubuntu:20.04' },
        { label: 'Debian 12', image: 'docker://debian:12' },
        { label: 'Python 3.11', image: 'docker://python:3.11' },
        { label: 'Node.js 20', image: 'docker://node:20' },
        { label: 'Custom...', image: '' }
    ];

    const selection = await vscode.window.showQuickPick(templates, {
        placeHolder: 'Select a base container image'
    });

    if (!selection) {
        return;
    }

    let image = selection.image;
    if (selection.label === 'Custom...') {
        const customImage = await vscode.window.showInputBox({
            prompt: 'Enter container image URI (e.g., docker://ubuntu:22.04 or library://ubuntu:22.04)',
            value: 'docker://ubuntu:22.04'
        });

        if (!customImage) {
            return;
        }
        image = customImage;
    }

    await config.create(image);
    vscode.window.showInformationMessage('Dev container configuration created!');

    // Open the devcontainer.json file
    const configPath = config.getConfigPath();
    const doc = await vscode.workspace.openTextDocument(configPath);
    await vscode.window.showTextDocument(doc);
}

async function showLogs() {
    outputLogger.show();
}

export function deactivate() {
    outputLogger?.info('Devtainer extension deactivated');
}
