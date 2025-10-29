Java.perform(function() {
    console.log("[*] WebView SSL Certificate Bypass Loading...");

    // 1. Bypass WebViewClient SSL errors
    try {
        var WebViewClient = Java.use('android.webkit.WebViewClient');
        
        WebViewClient.onReceivedSslError.implementation = function(view, handler, error) {
            console.log("[+] WebView SSL Error bypassed!");
            console.log("[+] Error URL: " + error.getUrl());
            handler.proceed(); // Proceed despite SSL error
            return;
        };
        
        console.log("[+] WebViewClient.onReceivedSslError hooked");
    } catch(e) {
        console.log("[-] WebViewClient hook failed: " + e);
    }

    // 2. Bypass SslErrorHandler
    try {
        var SslErrorHandler = Java.use('android.webkit.SslErrorHandler');
        SslErrorHandler.proceed.implementation = function() {
            console.log("[+] SslErrorHandler.proceed() called");
            return this.proceed();
        };
    } catch(e) {
        console.log("[-] SslErrorHandler not found");
    }

    // 3. Hook WebView loadUrl to monitor
    try {
        var WebView = Java.use('android.webkit.WebView');
        WebView.loadUrl.overload('java.lang.String').implementation = function(url) {
            console.log("[*] WebView loading: " + url);
            return this.loadUrl(url);
        };
    } catch(e) {
        console.log("[-] WebView.loadUrl hook failed");
    }

    // 4. Allow cleartext traffic
    try {
        var NetworkSecurityPolicy = Java.use('android.security.NetworkSecurityPolicy');
        NetworkSecurityPolicy.getInstance().isCleartextTrafficPermitted.overload().implementation = function() {
            console.log("[+] Cleartext traffic permitted");
            return true;
        };
        NetworkSecurityPolicy.getInstance().isCleartextTrafficPermitted.overload('java.lang.String').implementation = function(host) {
            console.log("[+] Cleartext traffic permitted for: " + host);
            return true;
        };
    } catch(e) {
        console.log("[-] NetworkSecurityPolicy hook failed");
    }

    // 5. Disable certificate validation in WebView SSL
    try {
        var WebViewDatabase = Java.use('android.webkit.WebViewDatabase');
        WebViewDatabase.getInstance.implementation = function(context) {
            console.log("[+] WebViewDatabase.getInstance() called");
            return this.getInstance(context);
        };
    } catch(e) {}

    console.log("[*] WebView SSL bypass complete!");
});