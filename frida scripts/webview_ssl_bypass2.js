Java.perform(function() {
    console.log("[*] Aggressive WebView SSL Bypass...");

    // Hook all WebViewClient methods
    var WebViewClient = Java.use('android.webkit.WebViewClient');
    
    WebViewClient.onReceivedSslError.implementation = function(view, handler, error) {
        console.log("[+] SSL Error Details:");
        console.log("    URL: " + error.getUrl());
        console.log("    Primary Error: " + error.getPrimaryError());
        handler.proceed();
    };

    WebViewClient.onReceivedError.implementation = function(view, errorCode, description, failingUrl) {
        console.log("[!] WebView Error: " + description + " at " + failingUrl);
        // Don't call original to suppress error
    };

    // Hook Chrome WebView if used
    try {
        var ChromeWebViewClient = Java.use('com.android.webview.chromium.WebViewContentsClientAdapter');
        ChromeWebViewClient.onReceivedSslError.implementation = function(handler, error) {
            console.log("[+] Chrome WebView SSL bypassed");
            handler.proceed();
        };
    } catch(e) {
        console.log("[-] Chrome WebView not found");
    }

    console.log("[*] Aggressive bypass complete!");
});