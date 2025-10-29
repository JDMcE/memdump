# Mobile App Pentest Toolkit

A collection of tools for Android application security testing and memory analysis during authorized penetration testing engagements.

## Main Tool: memdump.py

A Python-based memory dumping tool using Frida to extract and analyze memory regions from Android applications. Useful for identifying sensitive data in memory, analyzing app behavior, and discovering hardcoded secrets during security assessments.

### Features

- **Process Enumeration**: List all running processes on connected Android device
- **Flexible Targeting**: Attach by PID or package name; auto-spawn if needed
- **Filtered Memory Dumping**: Target specific memory regions by protection flags (r--, rw-, r-x, etc.)
- **Chunked Reading**: Efficiently reads large memory regions in 256KB chunks to prevent crashes
- **String Extraction**: Built-in capability to extract printable strings from memory dumps
- **Intelligent Filtering**: Automatically skips JIT cache regions and oversized ranges
- **Detailed Logging**: Comprehensive output with summary, error logs, and extracted strings

### Prerequisites

```bash
# Install Python dependencies
pip install frida frida-tools

# Android device setup
# 1. Enable USB debugging on your Android device
# 2. Download and install frida-server on the device
#    https://github.com/frida/frida/releases
# 3. Run frida-server on the device:
adb push frida-server /data/local/tmp/
adb shell "chmod 755 /data/local/tmp/frida-server"
adb shell "/data/local/tmp/frida-server &"
```

### Usage

#### List Running Processes
```bash
python memdump.py --list
```

#### Basic Memory Dump
```bash
# Dump by package name
python memdump.py com.example.app

# Dump by PID
python memdump.py 1234
```

#### Advanced Options
```bash
# Extract strings from memory
python memdump.py com.example.app -s

# Increase max range size to 20MB
python memdump.py com.example.app -m 20

# Target readable/writable memory (heap, stack)
python memdump.py com.example.app -p "rw-"

# Include JIT cache regions (normally skipped)
python memdump.py com.example.app --no-skip-jit

# Combine options
python memdump.py com.example.app -s -m 50 -p "rw-"
```

### Memory Protection Filters

| Filter | Description | Common Uses |
|--------|-------------|-------------|
| `---` | No permissions (default) | Code sections, read-only data |
| `r--` | Read-only | Constants, strings |
| `rw-` | Read-write | Heap, stack, app data |
| `r-x` | Read-execute | Executable code |
| `rwx` | Full permissions | Suspicious regions |

### Output Files

All output is saved to the `./dump/` directory:

- **`dump_<base>_<size>.bin`** - Raw binary dumps of memory regions
- **`dump_summary.txt`** - Summary of all dumped/skipped/failed regions
- **`errors.txt`** - Detailed error log for failed reads
- **`strings.txt`** - Extracted strings (when using `-s` flag)

### Example Workflow

```bash
# 1. List processes to find target app
python memdump.py --list

# 2. Dump writable memory with string extraction
python memdump.py com.target.app -p "rw-" -s -m 15

# 3. Analyze the output
cat dump/strings.txt | grep -i "api\|key\|token\|password"

# 4. Examine specific memory regions
hexdump -C dump/dump_7b40000000_524288.bin | less
```

## Bonus: Frida Scripts

The `frida scripts/` directory contains JavaScript hooks for runtime manipulation:

- **`ssl-bypass.js`** - Bypass SSL certificate pinning
- **`root_detection_bypass.js`** - Bypass root detection mechanisms
- **`emulator-check-bypass.js`** - Spoof device characteristics to appear as physical device
- **`webview_ssl_bypass.js`** - WebView-specific SSL bypass
- **`jailmonkey-root-bypass.js`** - Target JailMonkey library

### Using Frida Scripts

```bash
# Load single script
frida -U -f com.example.app -l "frida scripts/ssl-bypass.js" --no-pause

# Combine multiple scripts
frida -U -f com.example.app \
  -l "frida scripts/root_detection_bypass.js" \
  -l "frida scripts/ssl-bypass.js" \
  --no-pause
```

## Legal Disclaimer

**⚠️ IMPORTANT: This toolkit is intended for authorized security testing only.**

- Only use on applications you have explicit permission to test
- Designed for security researchers, penetration testers, and bug bounty hunters
- Not for use on production applications without proper authorization
- Memory dumps may contain sensitive information - handle responsibly
- Users are solely responsible for compliance with applicable laws and regulations

Unauthorized access to computer systems is illegal. Always obtain proper authorization before testing.

## Use Cases

- Mobile application security assessments
- Memory forensics and analysis
- Detection of hardcoded secrets (API keys, tokens, credentials)
- Reverse engineering research
- Security vulnerability discovery
- Educational purposes for learning mobile security

## Troubleshooting

**"Failed to connect to device"**
- Ensure `adb devices` shows your device
- Verify frida-server is running on the device
- Check frida version matches between host and device

**"Process not found"**
- Use `--list` to verify the package name
- App may not be running (script will attempt to spawn it)

**"RPC ERROR" or read failures**
- Some memory regions are protected; check `errors.txt`
- Try reducing max size with `-m` flag
- JIT regions are automatically skipped unless `--no-skip-jit` is used

**Large memory usage**
- Reduce max range size: `-m 5`
- Skip string extraction to save processing time
- Target specific memory regions with `-p` filter

## Contributing

Contributions are welcome! Please ensure all additions:
- Are intended for defensive security purposes
- Include appropriate documentation
- Follow existing code patterns

## License

This project is provided for educational and authorized security testing purposes. Use responsibly and ethically.

---

**Note**: This toolkit is for defensive security research. Always obtain proper authorization before testing any application or system you do not own.
