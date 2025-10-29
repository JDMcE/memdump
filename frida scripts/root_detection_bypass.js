Java.perform(function() {
    console.log("[*] Starting Root Detection Bypass...");

    // 1. Bypass common root detection packages
    var rootPackages = [
        "com.noshufou.android.su",
        "com.noshufou.android.su.elite",
        "eu.chainfire.supersu",
        "com.koushikdutta.superuser",
        "com.thirdparty.superuser",
        "com.yellowes.su",
        "com.topjohnwu.magisk",
        "com.kingroot.kinguser",
        "com.kingo.root",
        "com.smedialink.oneclickroot",
        "com.zhiqupk.root.global",
        "com.alephzain.framaroot"
    ];

    var rootBinaries = [
        "su",
        "busybox",
        "supersu",
        "Superuser.apk",
        "KingoUser.apk",
        "SuperSu.apk",
        "magisk"
    ];

    var rootProperties = [
        "ro.build.selinux",
        "ro.debuggable",
        "service.adb.root",
        "ro.secure"
    ];

    // 2. Hook Runtime.exec()
    var Runtime = Java.use('java.lang.Runtime');
    var exec = Runtime.exec.overload('[Ljava.lang.String;');
    exec.implementation = function(cmd) {
        var cmdString = cmd.join(" ");
        if (cmdString.indexOf("su") != -1 || 
            cmdString.indexOf("which") != -1 ||
            cmdString.indexOf("busybox") != -1 ||
            cmdString.indexOf("magisk") != -1) {
            console.log("[+] Blocked command: " + cmdString);
            throw new Error("Command not found");
        }
        return exec.call(this, cmd);
    };

    // 3. Hook File.exists() for root files
    var File = Java.use('java.io.File');
    File.exists.implementation = function() {
        var path = this.getAbsolutePath();
        
        // Check against known root paths
        var rootPaths = [
            "/system/app/Superuser.apk",
            "/sbin/su",
            "/system/bin/su",
            "/system/xbin/su",
            "/data/local/xbin/su",
            "/data/local/bin/su",
            "/system/sd/xbin/su",
            "/system/bin/failsafe/su",
            "/data/local/su",
            "/su/bin/su",
            "/system/xbin/which",
            "/data/adb/magisk",
            "/sbin/magisk",
            "/system/xbin/busybox"
        ];

        for (var i = 0; i < rootPaths.length; i++) {
            if (path.indexOf(rootPaths[i]) != -1) {
                console.log("[+] File.exists() bypassed for: " + path);
                return false;
            }
        }
        return this.exists.call(this);
    };

    // 4. Hook PackageManager for root app detection
    try {
        var PackageManager = Java.use('android.app.ApplicationPackageManager');
        PackageManager.getPackageInfo.overload('java.lang.String', 'int').implementation = function(packageName, flags) {
            for (var i = 0; i < rootPackages.length; i++) {
                if (packageName == rootPackages[i]) {
                    console.log("[+] Blocked package check: " + packageName);
                    throw Java.use('android.content.pm.PackageManager$NameNotFoundException').$new();
                }
            }
            return this.getPackageInfo.call(this, packageName, flags);
        };
    } catch(e) {
        console.log("[-] PackageManager hook failed: " + e);
    }

    // 5. Hook System.getProperty() for build properties
    var System = Java.use('java.lang.System');
    System.getProperty.overload('java.lang.String').implementation = function(property) {
        if (property == "ro.build.tags") {
            console.log("[+] Build tags check bypassed");
            return "release-keys";
        }
        if (property == "ro.debuggable") {
            console.log("[+] Debuggable check bypassed");
            return "0";
        }
        if (property == "ro.secure") {
            console.log("[+] Secure check bypassed");
            return "1";
        }
        return this.getProperty.call(this, property);
    };

    // 6. RootBeer library bypass (common root detection library)
    try {
        var RootBeer = Java.use('com.scottyab.rootbeer.RootBeer');
        RootBeer.isRooted.implementation = function() {
            console.log("[+] RootBeer.isRooted() bypassed");
            return false;
        };
        RootBeer.isRootedWithoutBusyBoxCheck.implementation = function() {
            console.log("[+] RootBeer.isRootedWithoutBusyBoxCheck() bypassed");
            return false;
        };
    } catch(e) {
        console.log("[-] RootBeer not found");
    }

    // 7. Google SafetyNet bypass attempt
    try {
        var SafetyNetAttestation = Java.use('com.google.android.gms.safetynet.SafetyNetApi$AttestationResponse');
        SafetyNetAttestation.getJwsResult.implementation = function() {
            console.log("[+] SafetyNet bypassed (may not work for all cases)");
            return this.getJwsResult.call(this);
        };
    } catch(e) {
        console.log("[-] SafetyNet API not found");
    }

    // 8. Hook native methods (checks for su binary via native code)
    try {
        var NativeCheck = Java.use('java.lang.ProcessBuilder');
        NativeCheck.start.implementation = function() {
            var command = this.command.value;
            var cmdString = command.toString();
            if (cmdString.indexOf("su") != -1 || cmdString.indexOf("which") != -1) {
                console.log("[+] ProcessBuilder blocked: " + cmdString);
                throw new Error("Command not found");
            }
            return this.start.call(this);
        };
    } catch(e) {
        console.log("[-] ProcessBuilder hook failed");
    }

    console.log("[*] Root Detection Bypass complete!");
});