// TEMPORAIRE : coupe Firebase, Firestore, YouTube et google.com pour garder une console propre 
(function () { 
    var BLOQUE = ['googleapis.com', 'workers.dev', 'google.com']; 
    function bloque(u) { 
        u = String(u); 
        if (u.indexOf('bt-youtube.') !== -1) return false;   // le worker des VIDEOS (ordinateur) reste autorise
        for (var i = 0; i < BLOQUE.length; i++) { if (u.indexOf(BLOQUE[i]) !== -1) return true; } 
        return false; 
    } 
    var f = window.fetch; 
    window.fetch = function (u) { 
        var url = (u && u.url) ? u.url : u; 
        if (bloque(url)) return Promise.reject(new TypeError('hors ligne')); 
        return f.apply(this, arguments); 
    }; 
    var op = XMLHttpRequest.prototype.open; 
    XMLHttpRequest.prototype.open = function (m, u) { 
        if (bloque(u)) arguments[1] = 'data:,'; 
        return op.apply(this, arguments); 
    }; 
    var d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'); 
    if (d && d.set) Object.defineProperty(HTMLImageElement.prototype, 'src', { 
        get: d.get, configurable: true, 
        set: function (v) { if (bloque(v)) return; d.set.call(this, v); } 
    }); 
    function filtre(fn) { 
        return function () { 
            var s = String(arguments[0]); 
            if (s.indexOf('@firebase') !== -1 || s.indexOf('ERR_NAME_NOT_RESOLVED') !== -1) return; 
            return fn.apply(console, arguments); 
        }; 
    } 
    console.warn = filtre(console.warn); 
    console.error = filtre(console.error); 
    console.log('[HORS-LIGNE] reseau externe coupe temporairement'); 
})(); 
