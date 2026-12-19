// Menu trên điện thoại + nút sao chép. Không gọi dịch vụ ngoài.
(function () {
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  document.querySelectorAll('.copy').forEach(function (box) {
    var b = box.querySelector('button');
    var c = box.querySelector('code');
    if (!b || !c) return;
    b.addEventListener('click', function () {
      var text = c.textContent.trim();
      var done = function () {
        var old = b.textContent;
        b.textContent = 'Đã chép';
        setTimeout(function () { b.textContent = old; }, 1600);
      };
      if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(done, function () {});
      } else {
        var r = document.createRange();
        r.selectNodeContents(c);
        var s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        try { document.execCommand('copy'); done(); } catch (e) {}
      }
    });
  });
})();
