import frida
import sys
import os
import time
import string

def on_message(message, data):
    if message['type'] == 'send':
        payload = message.get('payload', '')
        if isinstance(payload, dict):
            print(f"[FRIDA] {payload}")
        else:
            print(f"[FRIDA] {payload}")
    elif message['type'] == 'error':
        print(f"[!] Frida Error: {message['stack']}")

def list_processes():
    device = frida.get_usb_device()
    processes = device.enumerate_processes()
    
    print("\n[*] Running processes:")
    print(f"{'PID':<8} {'Name':<40}")
    print("-" * 50)
    
    for proc in processes:
        print(f"{proc.pid:<8} {proc.name:<40}")
    print()

def extract_strings(data, min_length=4):
    if not data:
        return []
    
    strings_found = []
    current_string = ""
    printable_chars = set(string.printable) - set(string.whitespace) | {' '}
    
    for byte in data:
        char = chr(byte)
        if char in printable_chars:
            current_string += char
        else:
            if len(current_string) >= min_length:
                strings_found.append(current_string)
            current_string = ""
    
    if len(current_string) >= min_length:
        strings_found.append(current_string)
    
    return strings_found

def dump_memory(target, output_dir="./dump", max_size_mb=10, extract_strings_flag=False, min_string_length=4, protection_filter="---", skip_jit=True):
    if not os.path.exists(output_dir):
        os.makedirs(output_dir)
        print(f"[*] Created output directory: {output_dir}")
    
    device = frida.get_usb_device()
    
    try:
        pid = int(target)
        print(f"[*] Attaching to PID {pid}...")
        session = device.attach(pid)
    except ValueError:
        print(f"[*] Attaching to package {target}...")
        try:
            session = device.attach(target)
        except frida.ProcessNotFoundError:
            print(f"[!] Process not running. Starting {target}...")
            pid = device.spawn([target])
            session = device.attach(pid)
            device.resume(pid)
            time.sleep(2)
    
    # Optimized: read in chunks of 64KB
    script_code = """
    rpc.exports = {
        enumranges: function(protectionFilter) {
            var ranges = Process.enumerateRanges({
                protection: protectionFilter,
                coalesce: false
            });
            var results = [];
            
            ranges.forEach(function(range) {
                if (range.size > 0) {
                    results.push({
                        base: range.base.toString(),
                        size: range.size,
                        protection: range.protection,
                        file: range.file ? range.file.path : 'anonymous'
                    });
                }
            });
            
            return results;
        },
        
        readchunk: function(base, offset, size) {
            try {
                var addr = ptr(base).add(offset);

                // Try to read memory
                var bytes = addr.readByteArray(size);

                if (bytes === null) {
                    return {success: false, error: 'readByteArray returned null'};
                }

                // Convert to array
                var arr = new Uint8Array(bytes);
                var result = [];
                for (var i = 0; i < arr.length; i++) {
                    result.push(arr[i]);
                }

                return {success: true, data: result};

            } catch(e) {
                return {success: false, error: e.toString() + ' | Stack: ' + (e.stack || 'no stack')};
            }
        }
    };
    """
    
    script = session.create_script(script_code)
    script.on('message', on_message)
    script.load()
    
    print(f"[*] Enumerating memory ranges with protection: {protection_filter}")
    ranges = script.exports_sync.enumranges(protection_filter)
    
    print(f"[*] Found {len(ranges)} memory ranges")
    print(f"[*] Max range size: {max_size_mb} MB")
    print(f"[*] Skip JIT caches: {skip_jit}")
    if extract_strings_flag:
        print(f"[*] String extraction enabled")
    print()
    
    max_size_bytes = max_size_mb * 1024 * 1024
    chunk_size = 256 * 1024  # 256KB chunks - faster with Memory.readByteArray
    
    dump_count = 0
    total_size = 0
    skipped_count = 0
    error_count = 0
    all_strings = []
    
    summary_file = os.path.join(output_dir, "dump_summary.txt")
    error_log_file = os.path.join(output_dir, "errors.txt")
    strings_file = os.path.join(output_dir, "strings.txt")
    
    with open(summary_file, 'w') as summary, open(error_log_file, 'w') as error_log:
        summary.write(f"Memory Dump Summary\n")
        summary.write(f"===================\n")
        summary.write(f"Protection Filter: {protection_filter}\n")
        summary.write(f"Total Ranges: {len(ranges)}\n")
        summary.write(f"Max Range Size: {max_size_mb} MB\n\n")
        
        error_log.write("Error Log\n")
        error_log.write("=========\n\n")
        
        for i, range_info in enumerate(ranges):
            base = range_info['base']
            size = range_info['size']
            protection = range_info['protection']
            file_path = range_info['file']
            
            size_mb = size / (1024 * 1024)
            size_kb = size / 1024
            
            # Skip problematic regions
            if skip_jit and ('jit' in file_path.lower() or 'deleted' in file_path.lower()):
                skipped_count += 1
                summary.write(f"SKIPPED (JIT): {base} - {size} - {protection} - {file_path}\n")
                if i < 20:
                    print(f"[{i+1}] SKIP (JIT): {base} - {file_path}")
                continue
            
            # Skip too large
            if size > max_size_bytes:
                skipped_count += 1
                summary.write(f"SKIPPED (SIZE): {base} - {size} - {protection} - {file_path}\n")
                if i < 20:
                    print(f"[{i+1}] SKIP (SIZE): {base} ({size_mb:.2f} MB)")
                continue
            
            if i < 50 or (dump_count > 0 and dump_count < 10):
                print(f"[{i+1}] Reading: {base} ({size_kb:.2f} KB) - {protection} - {file_path[:50]}")
            
            try:
                # Read in chunks
                all_data = bytearray()
                offset = 0
                failed = False
                
                while offset < size:
                    read_size = min(chunk_size, size - offset)

                    try:
                        result = script.exports_sync.readchunk(base, offset, read_size)
                    except Exception as rpc_error:
                        error_msg = str(rpc_error)
                        if offset == 0:
                            if i < 20:
                                print(f"    RPC ERROR: {error_msg[:80]}")
                            error_log.write(f"{base} - {size} bytes - {protection} - {file_path}\n")
                            error_log.write(f"  RPC Error at offset {offset}: {error_msg}\n\n")
                            error_count += 1
                            summary.write(f"ERROR: {base} - {size} - {protection} - {file_path}\n")
                        failed = True
                        break

                    if not result.get('success', False):
                        error_msg = result.get('error', 'Unknown error')
                        if offset == 0:  # Only log if first chunk fails
                            if i < 20:
                                print(f"    ERROR: {error_msg[:80]}")
                            error_log.write(f"{base} - {size} bytes - {protection} - {file_path}\n")
                            error_log.write(f"  Error at offset {offset}: {error_msg}\n\n")
                            error_count += 1
                            summary.write(f"ERROR: {base} - {size} - {protection} - {file_path}\n")
                        failed = True
                        break
                    
                    data_chunk = bytes(result['data'])
                    all_data.extend(data_chunk)
                    offset += len(data_chunk)
                    
                    # Progress for large files
                    if size > 512 * 1024 and dump_count < 5:
                        progress = (offset / size) * 100
                        print(f"    Progress: {progress:.1f}%", end='\r')
                
                if failed:
                    continue
                
                if size > 512 * 1024 and dump_count < 5:
                    print()  # New line after progress
                
                if dump_count < 10:
                    print(f"    SUCCESS: Read {len(all_data)} bytes")
                
                # Save dump
                base_clean = base.replace('0x', '')
                filename = f"{output_dir}/dump_{base_clean}_{size}.bin"
                with open(filename, 'wb') as f:
                    f.write(all_data)
                
                dump_count += 1
                total_size += len(all_data)
                summary.write(f"DUMPED: {base} - {size} - {protection} - {file_path}\n")
                
                # Extract strings
                if extract_strings_flag:
                    strings = extract_strings(all_data, min_string_length)
                    if strings:
                        if dump_count <= 5:
                            print(f"    STRINGS: Found {len(strings)} strings")
                        all_strings.append(f"\n{'='*80}")
                        all_strings.append(f"Range: {base} - {size} bytes - {file_path}")
                        all_strings.append(f"{'='*80}")
                        all_strings.extend(strings)
                
            except Exception as e:
                if i < 20:
                    print(f"    EXCEPTION: {e}")
                error_log.write(f"{base} - {size} bytes - {protection} - {file_path}\n")
                error_log.write(f"  Exception: {str(e)}\n\n")
                error_count += 1
    
    # Save strings
    if extract_strings_flag and all_strings:
        with open(strings_file, 'w', encoding='utf-8', errors='ignore') as f:
            for s in all_strings:
                f.write(s + '\n')
        print(f"\n[+] Saved {len(all_strings)} lines to {strings_file}")
    
    print(f"\n{'='*60}")
    print(f"[+] Dumped: {dump_count} ranges ({total_size / (1024*1024):.2f} MB)")
    print(f"[+] Skipped: {skipped_count} ranges")
    print(f"[+] Errors: {error_count} ranges")
    print(f"[+] Output: {os.path.abspath(output_dir)}")
    if extract_strings_flag and all_strings:
        file_size = os.path.getsize(strings_file) / 1024
        print(f"[+] Strings: {strings_file} ({file_size:.1f} KB)")
    print(f"{'='*60}")
    
    session.detach()

def main():
    if len(sys.argv) < 2:
        print("Usage: python memdump.py <pid> [options]")
        print("Options:")
        print("  -s              Extract strings")
        print("  -m <MB>         Max size per range (default: 10)")
        print("  -p <prot>       Protection filter (default: ---)")
        print("  --no-skip-jit   Don't skip JIT cache regions")
        print("  --list          List processes")
        sys.exit(1)
    
    if sys.argv[1] == "--list":
        list_processes()
        sys.exit(0)
    
    target = sys.argv[1]
    max_size = 10  # Lower default to avoid crashes
    extract_strings_flag = '-s' in sys.argv
    protection = "---"
    skip_jit = '--no-skip-jit' not in sys.argv
    
    for i, arg in enumerate(sys.argv):
        if arg == '-m' and i + 1 < len(sys.argv):
            max_size = int(sys.argv[i + 1])
        if arg == '-p' and i + 1 < len(sys.argv):
            protection = sys.argv[i + 1]
    
    dump_memory(target, "./dump", max_size, extract_strings_flag, 4, protection, skip_jit)

if __name__ == "__main__":
    main()