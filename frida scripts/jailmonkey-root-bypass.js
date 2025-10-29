Java.perform(function() {
    console.log("[*] Starting JailMonkey bypass with actual methods...");

    try {
        var JailMonkeyModule = Java.use('com.gantix.JailMonkey.JailMonkeyModule');
        
        // 1. Hook getConstants() - This is the main method that returns all checks
        JailMonkeyModule.getConstants.implementation = function() {
            console.log("[+] JailMonkey.getConstants() called - returning safe values");
            
            var HashMap = Java.use('java.util.HashMap');
            var map = HashMap.$new();
            
            // Return false for all root/security checks
            map.put("isJailBroken", false);
            map.put("canMockLocation", false);
            map.put("isOnExternalStorage", false);
            map.put("AdbEnabled", false);
            map.put("isDevelopmentSettingsMode", false);
            map.put("isDebuggedMode", false);
            map.put("hookDetected", false);
            map.put("isRooted", false);
            
            console.log("[+] JailMonkey constants spoofed!");
            return map;
        };
        
        // 2. Hook isDebuggedMode
        JailMonkeyModule.isDebuggedMode.implementation = function() {
            console.log("[+] JailMonkey.isDebuggedMode() bypassed");
            return false;
        };
        
        // 3. Hook isDevelopmentSettingsMode
        JailMonkeyModule.isDevelopmentSettingsMode.implementation = function() {
            console.log("[+] JailMonkey.isDevelopmentSettingsMode() bypassed");
            return false;
        };
        
        console.log("[+] JailMonkey successfully bypassed!");
        
    } catch(e) {
        console.log("[-] Error hooking JailMonkey: " + e);
    }

    // 4. Additional standard root detection bypasses
    
    // Hook Runtime.exec()
    var Runtime = Java.use('java.lang.Runtime');
    var exec = Runtime.exec.overload('[Ljava.lang.String;');
    exec.implementation = function(cmd) {
        var cmdString = cmd.join(" ");
        if (cmdString.indexOf("su") != -1 || 
            cmdString.indexOf("which") != -1 ||
            cmdString.indexOf("busybox") != -1 ||
            cmdString.indexOf("magisk") != -1) {
            console.log("[+] Blocked command: " + cmdString);
            throw Java.use('java.io.IOException').$new("Cannot run program");
        }
        return exec.call(this, cmd);
    };

    // Hook File.exists()
    var File = Java.use('java.io.File');
    var exists = File.exists;
    exists.implementation = function() {
        var path = this.getAbsolutePath();
        
        var rootPaths = [
            "/sbin/su", "/system/bin/su", "/system/xbin/su",
            "/data/local/xbin/su", "/data/local/bin/su",
            "/system/sd/xbin/su", "/system/bin/failsafe/su",
            "/data/local/su", "/su/bin/su", "/system/app/Superuser.apk",
            "/data/adb/magisk", "/sbin/magisk"
        ];

        for (var i = 0; i < rootPaths.length; i++) {
            if (path.indexOf(rootPaths[i]) != -1) {
                console.log("[+] File.exists() blocked: " + path);
                return false;
            }
        }
        return exists.call(this);
    };

    // Hook Settings for ADB/Developer mode
    try {
        var Settings = Java.use('android.provider.Settings$Secure');
        Settings.getInt.overload('android.content.ContentResolver', 'java.lang.String', 'int').implementation = function(resolver, name, def) {
            if (name == "adb_enabled") {
                console.log("[+] ADB check bypassed");
                return 0;
            }
            if (name == "development_settings_enabled") {
                console.log("[+] Developer settings check bypassed");
                return 0;
            }
            return this.getInt.call(this, resolver, name, def);
        };
    } catch(e) {
        console.log("[-] Settings hook failed");
    }

    // Hook Build.TAGS
    try {
        var Build = Java.use('android.os.Build');
        Build.TAGS.value = "release-keys";
    } catch(e) {}

    // Hook ApplicationInfo for debuggable flag
    try {
        var ApplicationInfo = Java.use('android.content.pm.ApplicationInfo');
        ApplicationInfo.flags.value = 0;
        console.log("[+] ApplicationInfo.flags set to non-debuggable");
    } catch(e) {}

    console.log("[*] Complete bypass loaded!");
});