import * as vscode from 'vscode';

export class RemoteContext {
    /**
     * Check if we're running in a remote SSH context
     */
    static isRemoteSSH(): boolean {
        return vscode.env.remoteName === 'ssh-remote';
    }

    /**
     * Check if we're running in any remote context (SSH, WSL, Container, etc.)
     */
    static isRemote(): boolean {
        return vscode.env.remoteName !== undefined;
    }

    /**
     * Get the remote name (ssh-remote, wsl, dev-container, etc.)
     */
    static getRemoteName(): string | undefined {
        return vscode.env.remoteName;
    }

    /**
     * Get remote-specific information for logging
     */
    static getRemoteInfo(): string {
        if (!this.isRemote()) {
            return 'Local environment';
        }

        const remoteName = this.getRemoteName();
        if (remoteName === 'ssh-remote') {
            return 'Remote SSH environment';
        } else if (remoteName === 'wsl') {
            return 'WSL environment';
        } else if (remoteName === 'dev-container') {
            return 'Dev Container environment';
        } else {
            return `Remote environment: ${remoteName}`;
        }
    }

    /**
     * Check if Apptainer is likely to be available in this context
     * (more likely on remote SSH/Linux than on local Mac/Windows)
     */
    static isLikelyApptainerContext(): boolean {
        // Apptainer is most commonly found on remote HPC systems
        if (this.isRemoteSSH()) {
            return true;
        }

        // Also common in WSL
        if (this.getRemoteName() === 'wsl') {
            return true;
        }

        // Less likely on local Mac/Windows, but possible
        return false;
    }
}
