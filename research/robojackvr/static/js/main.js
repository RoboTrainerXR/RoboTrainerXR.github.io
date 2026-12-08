// Render inline meters in the results table from each cell's data-v value.
document.querySelectorAll('table.results td[data-v]').forEach(function (td) {
  var v = parseFloat(td.getAttribute('data-v'));
  var col = td.cellIndex === 3 ? 'held-out' : 'official';
  var row = td.parentElement.querySelector('th').textContent.trim();
  td.innerHTML =
    '<div class="meter" title="' + row + ' — ' + col + ' success: ' + v.toFixed(1) + '%">' +
    '<span class="track"><span class="fill" style="width:' + v + '%"></span></span>' +
    '<span class="val">' + v.toFixed(1) + '%</span></div>';
});

// Copy BibTeX.
document.querySelectorAll('.copy').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var text = document.getElementById(btn.dataset.target).innerText;
    var done = function () {
      btn.textContent = 'Copied';
      setTimeout(function () { btn.textContent = 'Copy'; }, 1500);
    };
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).then(done, function () {});
    }
  });
});
