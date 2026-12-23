function bcOverlay(node) {
  var o = document.createElement('div');
  o.setAttribute('role', 'dialog');
  o.style.cssText =
    'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center';
  node.style.cssText =
    'width:100%;height:100%;object-fit:contain;background:#000';
  var b = document.createElement('button');
  b.textContent = '✕';
  b.setAttribute('aria-label', 'Fechar');
  b.style.cssText =
    'position:absolute;top:16px;right:16px;z-index:2;width:44px;height:44px;border:0;border-radius:50%;background:#fff;color:#000;font-size:22px;cursor:pointer';
  function close() {
    if (node.tagName === 'VIDEO') node.pause();
    o.remove();
    document.removeEventListener('keydown', esc);
  }
  function esc(e) {
    if (e.key === 'Escape') close();
  }
  b.onclick = close;
  o.onclick = function (e) {
    if (e.target === o) close();
  };
  document.addEventListener('keydown', esc);
  o.appendChild(node);
  o.appendChild(b);
  document.body.appendChild(o);
}
function bcFull(el, make) {
  make();
}
document.querySelectorAll('video').forEach(function (v) {
  v.style.cursor = 'pointer';
  v.title = 'Clique para abrir em tela cheia';
  v.addEventListener('click', function () {
    if (document.fullscreenElement) return;
    v.muted = false;
    v.volume = 1;
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
    bcFull(v, function () {
      v.pause();
      var c = document.createElement('video');
      c.src = v.currentSrc || v.src;
      c.controls = true;
      c.autoplay = true;
      c.muted = false;
      c.playsInline = true;
      bcOverlay(c);
    });
  });
});
document
  .querySelectorAll('article img,img[src*=relato]')
  .forEach(function (im) {
    im.style.cursor = 'zoom-in';
    im.title = 'Clique para abrir em tela cheia';
    im.addEventListener('click', function () {
      if (document.fullscreenElement) return;
      bcFull(im, function () {
        var c = document.createElement('img');
        c.src = im.currentSrc || im.src;
        c.alt = im.alt;
        bcOverlay(c);
      });
    });
  });
