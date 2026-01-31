# Devtainer - Dev Containers for Apptainer

**Bring Dev Container support to Apptainer/Singularity!**

Devtainer enables you to use the [Dev Container specification](https://containers.dev/) with Apptainer (formerly Singularity) instead of Docker. This is particularly useful in HPC, academic, and research environments where Docker is often unavailable or restricted due to security policies.

## Features

- ✅ Use standard `.devcontainer/devcontainer.json` configurations
- ✅ Support for Apptainer and Singularity
- ✅ Pull images from Docker Hub, library://, and other registries
- ✅ Build containers from Dockerfiles
- ✅ Dev container configuration templates
- ✅ Container rebuild functionality
- 🚧 Full VS Code integration with remote development (coming soon)
- 🚧 Extension installation inside containers (coming soon)
- 🚧 Port forwarding (coming soon)

## Requirements

- **VS Code** 1.85.0 or higher
- **Apptainer** or **Singularity** installed and accessible in PATH
  - Install Apptainer: https://apptainer.org/docs/admin/main/installation.html
  - Or use Singularity if already available on your system

## Installation

1. Download the `.vsix` file from releases
2. In VS Code, go to Extensions view (`Ctrl+Shift+X`)
3. Click the `...` menu and select "Install from VSIX..."
4. Select the downloaded `.vsix` file

Or install from source:
```bash
cd devtainer
npm install
npm run compile
```

## Usage

### Create a Dev Container Configuration

1. Open a workspace folder in VS Code
2. Run command: `Devtainer: Add Dev Container Configuration`
3. Select a base container image template
4. Edit `.devcontainer/devcontainer.json` as needed

Example configuration with image:
```json
{
  "name": "My Project",
  "image": "docker://ubuntu:22.04",
  "customizations": {
    "vscode": {
      "extensions": ["ms-python.python"],
      "settings": {}
    }
  },
  "forwardPorts": [8000],
  "remoteUser": "root",
  "workspaceFolder": "/workspace",
  "postCreateCommand": "apt-get update && apt-get install -y python3 python3-pip"
}
```

Example with Apptainer definition file (.def):
```json
{
  "name": "HPC Development",
  "build": {
    "deffile": ".devcontainer/apptainer.def",
    "context": "..",
    "args": {
      "PYTHON_VERSION": "3.11"
    }
  },
  "remoteUser": "root",
  "workspaceFolder": "/workspace"
}
```

### Open Folder in Apptainer Container

1. Open a workspace folder with a `.devcontainer/devcontainer.json` file
2. Run command: `Devtainer: Open Folder in Container`
3. Wait for the container to build/pull and start

### Rebuild Container

If you've modified your dev container configuration:
1. Run command: `Devtainer: Rebuild Container`
2. The container will be rebuilt from scratch

## Configuration

Configure Devtainer in VS Code settings:

- `devtainer.apptainerPath`: Path to apptainer/singularity executable (default: `apptainer`)
- `devtainer.defaultImage`: Default container image (default: `docker://ubuntu:22.04`)
- `devtainer.bindMounts`: Additional bind mounts (format: `/host/path:/container/path`)
- `devtainer.overlaySize`: Overlay filesystem size in MB (default: `1024`)
- `devtainer.enableFakeroot`: Enable fakeroot for unprivileged builds (default: `false`)

## Supported Dev Container Properties

Currently supported properties in `devcontainer.json`:

- ✅ `name` - Container name
- ✅ `image` - Container image URI (e.g., `docker://ubuntu:22.04`, `library://ubuntu:22.04`)
- ✅ `build.dockerfile` - Path to Dockerfile
- ✅ `build.deffile` - Path to Apptainer definition file (.def) - **Native Apptainer format (recommended)**
- ✅ `build.context` - Build context directory
- ✅ `build.args` - Build arguments
- ✅ `postCreateCommand` - Command to run after container creation
- ✅ `remoteUser` - User to run as inside container
- ✅ `workspaceFolder` - Workspace mount point
- 🚧 `features` - Dev container features (coming soon)
- 🚧 `customizations.vscode.extensions` - Extensions to install (coming soon)
- 🚧 `forwardPorts` - Ports to forward (coming soon)
- 🚧 `mounts` - Additional mounts (coming soon)

## Why Apptainer?

Apptainer (formerly Singularity) is designed for HPC environments and offers:

- **Rootless operation** - No daemon or root privileges required
- **HPC-friendly** - Integrates with job schedulers (SLURM, PBS, etc.)
- **Security** - No privilege escalation by default
- **Performance** - Direct filesystem access, MPI support, GPU support
- **Wide adoption** - Available on most HPC clusters and supercomputers

## Limitations

This extension is in **early development**. Current limitations:

- Full VS Code remote development integration is not yet complete
- Extensions are not automatically installed inside containers
- Port forwarding is not yet implemented
- Terminal integration needs improvement
- Some dev container features are not yet supported

## Roadmap

- [ ] Full VS Code remote extension API integration
- [ ] Automatic extension installation in containers
- [ ] Port forwarding support
- [ ] Better terminal integration
- [ ] Dev Container Features support
- [ ] Multi-container setups
- [ ] Better Apptainer-specific configuration options
- [ ] Integration with SLURM and other job schedulers

## Contributing

Contributions are welcome! This is an open-source project aimed at bringing dev container support to the HPC community.

## License

MIT

## Resources

- [Apptainer Documentation](https://apptainer.org/docs/)
- [Dev Container Specification](https://containers.dev/)
- [VS Code Remote Development](https://code.visualstudio.com/docs/remote/remote-overview)
