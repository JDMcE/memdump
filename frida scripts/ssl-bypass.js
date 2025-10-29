Java.perform(function() {
    console.log("[*] Starting SSL Pinning Bypass...");

    // 1. Bypass TrustManager
    var TrustManager = Java.use('javax.net.ssl.X509TrustManager');
    var SSLContext = Java.use('javax.net.ssl.SSLContext');
    
    var TrustManagerImpl = Java.registerClass({
        name: 'com.sensepost.test.TrustManagerImpl',
        implements: [TrustManager],
        methods: {
            checkClientTrusted: function(chain, authType) {},
            checkServerTrusted: function(chain, authType) {},
            getAcceptedIssuers: function() {
                return [];
            }
        }
    });

    var TrustManagers = [TrustManagerImpl.$new()];
    var SSLContext_init = SSLContext.init.overload('[Ljavax.net.ssl.KeyManager;', '[Ljavax.net.ssl.TrustManager;', 'java.security.SecureRandom');
    
    SSLContext_init.implementation = function(keyManager, trustManager, secureRandom) {
        console.log("[+] SSLContext.init() called, bypassing TrustManager");
        SSLContext_init.call(this, keyManager, TrustManagers, secureRandom);
    };

    // 2. Bypass OkHttp3 CertificatePinner
    try {
        var CertificatePinner = Java.use('okhttp3.CertificatePinner');
        CertificatePinner.check.overload('java.lang.String', 'java.util.List').implementation = function(str, list) {
            console.log("[+] OkHttp3 CertificatePinner.check() bypassed");
            return;
        };
    } catch(err) {
        console.log("[-] OkHttp3 CertificatePinner not found");
    }

    // 3. Bypass WebView SSL Error Handler
    try {
        var WebViewClient = Java.use('android.webkit.WebViewClient');
        WebViewClient.onReceivedSslError.implementation = function(webView, sslErrorHandler, sslError) {
            console.log("[+] WebView SSL error bypassed");
            sslErrorHandler.proceed();
        };
    } catch(err) {
        console.log("[-] WebViewClient not found");
    }

    // 4. Bypass Apache HttpClient (legacy)
    try {
        var SSLSocketFactory = Java.use('org.apache.http.conn.ssl.SSLSocketFactory');
        SSLSocketFactory.getDefaultHostnameVerifier.implementation = function() {
            console.log("[+] Apache SSLSocketFactory bypassed");
            return Java.use('org.apache.http.conn.ssl.AllowAllHostnameVerifier').$new();
        };
    } catch(err) {
        console.log("[-] Apache HttpClient not found");
    }

    console.log("[*] SSL Pinning Bypass complete!");
});