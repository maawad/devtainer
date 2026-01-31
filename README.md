# Devtainer

**Dev Containers for Apptainer/Singularity**

Use the Dev Container spec with Apptainer instead of Docker. Perfect for HPC clusters where Docker isn't available.

## Quick Start

1. **Install**: Get the `.vsix` from releases → Extensions → Install from VSIX
2. **Create config**: Run `Devtainer: Add Dev Container Configuration`
3. **Open in container**: Run `Devtainer: Open Folder in Container`

## Why Use This?

- 🎯 **For HPC users** - Apptainer is available on most HPC clusters, Docker is not
- 🔒 **Rootless** - No sudo or daemon needed
- 🌐 **Remote-SSH** - Works seamlessly when SSH'd into HPC clusters
- 📦 **Standard format** - Uses `.devcontainer/devcontainer.json` like Docker

## Basic Example

Create `.devcontainer/devcontainer.json`:

```json
{
  "name": "My Project",
  "image": "docker://ubuntu:22.04",
  "postCreateCommand": "apt-get update && apt-get install -y python3"
}
```

Or with Apptainer definition file `.devcontainer/apptainer.def`:

```json
{
  "name": "HPC Dev",
  "build": {
    "deffile": ".devcontainer/apptainer.def"
  }
}
```

## Requirements

- **VS Code** 1.85+
- **Apptainer or Singularity** installed locally or on remote HPC system
- **Remote-SSH extension** (for HPC clusters)

## Key Commands

- `Devtainer: Open Folder in Container` - Start developing in container
- `Devtainer: Rebuild Container` - Rebuild after config changes
- `Devtainer: Add Dev Container Configuration` - Create new config

## Configuration

Set in VS Code settings:

```json
{
  "devtainer.apptainerPath": "apptainer",
  "devtainer.remoteApptainerPath": "/opt/apptainer/bin/apptainer",
  "devtainer.enableFakeroot": true
}
```

## Documentation

- [Remote-SSH Setup Guide](docs/REMOTE_SSH_GUIDE.md) - Using with HPC clusters
- [Apptainer Definition Examples](examples/APPTAINER_DEF_EXAMPLES.md) - Sample .def files

## Status

⚠️ **Early Development** - Basic functionality works, but:
- No automatic extension installation in containers yet
- No port forwarding yet
- Terminal integration is basic

## Contributing

PRs welcome! This is for the HPC community.

## License

MIT

## Links

- [Apptainer Docs](https://apptainer.org/docs/)
- [Dev Container Spec](https://containers.dev/)
