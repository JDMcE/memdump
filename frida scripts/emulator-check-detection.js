Java.perform(function() {
    // Search for emulator detection methods
    Java.enumerateLoadedClasses({
        onMatch: function(className) {
            if (className.indexOf("danskespil") != -1) {
                try {
                    var cls = Java.use(className);
                    var methods = cls.class.getDeclaredMethods();
                    methods.forEach(function(method) {
                        console.log(className + " -> " + method.getName());
                    });
                } catch(e) {}
            }
        },
        onComplete: function() {}
    });
});