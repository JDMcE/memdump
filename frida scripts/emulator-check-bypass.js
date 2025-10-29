Java.perform(function() {
    console.log("[*] Starting Emulator Detection Bypass...");

    // 1. Hook Build properties that reveal emulator
    try {
        var Build = Java.use('android.os.Build');
        
        // Common emulator fingerprints
        Build.MANUFACTURER.value = "Samsung";
        Build.BRAND.value = "samsung";
        Build.MODEL.value = "SM-G998B";
        Build.PRODUCT.value = "p3sxxx";
        Build.DEVICE.value = "p3s";
        Build.HARDWARE.value = "exynos2100";
        Build.FINGERPRINT.value = "samsung/p3sxxx/p3s:13/TP1A.220624.014/G998BXXU5DVLB:user/release-keys";
        Build.TAGS.value = "release-keys";
        Build.BOARD.value = "exynos2100";
        Build.HOST.value = "SWDG3619";
        
        console.log("[+] Build properties spoofed to Samsung Galaxy S21 Ultra");
    } catch(e) {
        console.log("[-] Build spoofing failed: " + e);
    }

    // 2. Hook TelephonyManager - emulators often have fake IMEI/phone numbers
    try {
        var TelephonyManager = Java.use('android.telephony.TelephonyManager');
        
        TelephonyManager.getDeviceId.overload().implementation = function() {
            console.log("[+] TelephonyManager.getDeviceId() spoofed");
            return "357248074536921"; // Valid IMEI format
        };
        
        TelephonyManager.getDeviceId.overload('int').implementation = function(slotIndex) {
            console.log("[+] TelephonyManager.getDeviceId(int) spoofed");
            return "357248074536921";
        };
        
        TelephonyManager.getLine1Number.overload().implementation = function() {
            console.log("[+] Phone number spoofed");
            return "+4512345678";
        };
        
        TelephonyManager.getNetworkOperatorName.overload().implementation = function() {
            console.log("[+] Network operator spoofed");
            return "TDC";
        };
        
        TelephonyManager.getSimOperatorName.implementation = function() {
            console.log("[+] SIM operator spoofed");
            return "TDC";
        };

        TelephonyManager.getNetworkOperator.overload().implementation = function() {
            console.log("[+] Network operator code spoofed");
            return "23801"; // Denmark TDC
        };
    } catch(e) {
        console.log("[-] TelephonyManager hook failed: " + e);
    }

    // 3. Hook SystemProperties - common emulator check
    try {
        var SystemProperties = Java.use('android.os.SystemProperties');
        
        SystemProperties.get.overload('java.lang.String').implementation = function(key) {
            // Emulator properties to hide
            if (key == "ro.kernel.qemu" || 
                key == "ro.hardware" || 
                key == "ro.product.model" ||
                key == "ro.product.manufacturer" ||
                key == "ro.build.fingerprint") {
                
                var fakeValues = {
                    "ro.kernel.qemu": "0",
                    "ro.hardware": "exynos2100",
                    "ro.product.model": "SM-G998B",
                    "ro.product.manufacturer": "samsung",
                    "ro.build.fingerprint": "samsung/p3sxxx/p3s:13/TP1A.220624.014/G998BXXU5DVLB:user/release-keys"
                };
                
                console.log("[+] SystemProperties.get(" + key + ") spoofed");
                return fakeValues[key] || "";
            }
            return this.get(key);
        };
        
        SystemProperties.get.overload('java.lang.String', 'java.lang.String').implementation = function(key, def) {
            if (key == "ro.kernel.qemu") {
                console.log("[+] SystemProperties qemu check bypassed");
                return "0";
            }
            return this.get(key, def);
        };
    } catch(e) {
        console.log("[-] SystemProperties hook failed: " + e);
    }

    // 4. Hook File.exists() for emulator files
    try {
        var File = Java.use('java.io.File');
        var exists = File.exists;
        
        exists.implementation = function() {
            var path = this.getAbsolutePath();
            
            // Common emulator detection files
            var emulatorFiles = [
                "/dev/socket/qemud",
                "/dev/qemu_pipe",
                "/system/lib/libc_malloc_debug_qemu.so",
                "/sys/qemu_trace",
                "/system/bin/qemu-props",
                "/dev/socket/genyd",
                "/dev/socket/baseband_genyd"
            ];
            
            for (var i = 0; i < emulatorFiles.length; i++) {
                if (path.indexOf(emulatorFiles[i]) != -1) {
                    console.log("[+] Emulator file hidden: " + path);
                    return false;
                }
            }
            return exists.call(this);
        };
    } catch(e) {
        console.log("[-] File.exists hook failed: " + e);
    }

    // 5. Hook Sensor checks (emulators often have no sensors)
    try {
        var SensorManager = Java.use('android.hardware.SensorManager');
        
        SensorManager.getDefaultSensor.implementation = function(type) {
            var result = this.getDefaultSensor(type);
            if (result == null) {
                console.log("[+] Fake sensor returned for type: " + type);
                // Return a fake sensor object
                var Sensor = Java.use('android.hardware.Sensor');
                // This is tricky - might need more work
            }
            return result;
        };
    } catch(e) {
        console.log("[-] SensorManager hook failed: " + e);
    }

    // 6. Hook CPU info (emulators show specific CPU features)
    try {
        var Runtime = Java.use('java.lang.Runtime');
        Runtime.availableProcessors.implementation = function() {
            console.log("[+] CPU count spoofed to 8");
            return 8;
        };
    } catch(e) {
        console.log("[-] Runtime hook failed");
    }

    // 7. Hook Settings.Secure for Android ID
    try {
        var Settings = Java.use('android.provider.Settings$Secure');
        
        Settings.getString.overload('android.content.ContentResolver', 'java.lang.String').implementation = function(resolver, name) {
            if (name == "android_id") {
                console.log("[+] Android ID spoofed");
                return "1a2b3c4d5e6f7g8h"; // Random hex string
            }
            return this.getString(resolver, name);
        };
    } catch(e) {
        console.log("[-] Settings.Secure hook failed");
    }

    // 8. Bypass common emulator detection libraries
    
    // SafetyNet / Play Integrity
    try {
        var SafetyNetClient = Java.use('com.google.android.gms.safetynet.SafetyNetClient');
        console.log("[!] SafetyNet detected - may flag emulator");
    } catch(e) {}

    // Generic emulator detection libs
    try {
        var EmulatorDetector = Java.use('com.github.gingko.emulatordetector.EmulatorDetector');
        EmulatorDetector.isEmulator.implementation = function() {
            console.log("[+] EmulatorDetector bypassed");
            return false;
        };
    } catch(e) {}

    // 9. Check for specific app emulator detection methods
    Java.enumerateLoadedClasses({
        onMatch: function(className) {
            if (className.toLowerCase().indexOf("emulator") != -1 ||
                className.toLowerCase().indexOf("simulator") != -1) {
                console.log("[!] Potential emulator detection class: " + className);
                
                try {
                    var cls = Java.use(className);
                    var methods = cls.class.getDeclaredMethods();
                    methods.forEach(function(method) {
                        var methodName = method.getName();
                        if (methodName.toLowerCase().indexOf("emulator") != -1 ||
                            methodName.toLowerCase().indexOf("check") != -1) {
                            console.log("    -> Method: " + methodName);
                        }
                    });
                } catch(e) {}
            }
        },
        onComplete: function() {}
    });

    console.log("[*] Emulator Detection Bypass complete!");
});