# Incode Binary Distribution

## Available Binaries

Standalone binaries for all major platforms (no runtime required):

- **Linux (x64)**: `incode-linux` (98 MB)
- **macOS (x64)**: `incode-macos` (62 MB)
- **Windows (x64)**: `incode-windows.exe` (109 MB)

## Installation

### Linux / macOS

```bash
# Download the binary for your platform
curl -L https://github.com/your-repo/incode/releases/latest/download/incode-linux -o incode

# Make it executable
chmod +x incode

# Move to PATH (optional)
sudo mv incode /usr/local/bin/
```

### Windows

```powershell
# Download incode-windows.exe
# Add to PATH or run directly
```

## Usage

```bash
# Scan for holes
./incode scan --holes

# Find ready work
./incode scan --ready

# Scan with filters
./incode scan --priority high --holes
```

## Building from Source

### Build all binaries

```bash
bun install
bun run build:all
```

This creates:
- `incode-linux` (Linux x64)
- `incode-macos` (macOS x64)
- `incode-windows.exe` (Windows x64)

### Build for specific platform

```bash
bun run build:binary:linux
bun run build:binary:macos
bun run build:binary:windows
```

### Build for current platform

```bash
bun run build:binary
```

## NPM Package

Alternatively, install via npm (requires Node.js/Bun):

```bash
npm install -g incode
# or
bun install -g incode
```

Then use:

```bash
incode scan --holes
```

## File Sizes

The binaries are large because they include the entire Bun runtime. This allows them to run without any dependencies.

- **Pros**: No runtime required, works anywhere
- **Cons**: Large file size (~60-110 MB)

If size is a concern, use the npm package instead (~23 KB bundled).
