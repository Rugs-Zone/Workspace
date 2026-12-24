/*__pwrule*/
/* 24 Dec 2026: the one rule for a NEW staff password. Returns why it is refused, or "" when it is fine. who = that person's name, login, email.
   It is never used at sign-in, so nobody's present password stops working. */
function rzPwProblem(pw, who) {
  pw = String(pw || "");
  var low = pw.toLowerCase(), flat = low.replace(/[^a-z0-9]/g, ""), stem = flat.replace(/[0-9]+$/, "");
  if (pw.length < 8) return "Use at least 8 characters.";
  var whole = " 12345678 123456789 1234567890 87654321 11223344 12341234 1q2w3e4r 1qaz2wsx abcd1234 abc12345 qwerty123 asdf1234 ";
  var leet = low.replace(/@/g, "a").replace(/\$/g, "s").replace(/[^a-z0-9]/g, "").replace(/[0-9]+$/, "");
  var words = " password passw0rd qwerty qwertyui qwertyuiop asdfghjk abcdefgh iloveyou welcome admin letmein changeme rugs rugszone rugscreation workspace ";
  if (/^(.)\1+$/.test(low) || (flat && whole.indexOf(" " + flat + " ") >= 0) || [stem, leet].some(function (x) { return x && words.indexOf(" " + x + " ") >= 0; }))
    return "This password is too common. Choose one that is harder to guess.";
  var own = [];
  (who || []).forEach(function (w) {
    w = String(w || "").toLowerCase().split("@")[0];
    [w].concat(w.split(/[^a-z0-9]+/)).forEach(function (p) { p = p.replace(/[^a-z0-9]/g, ""); own.push(p, p.replace(/[0-9]+$/, "")); });
  });
  if (own.some(function (p) { return p.length >= 3 && (flat === p || flat === p + p || stem === p); }))
    return "Do not use your own name or login as the password.";
  return "";
}
/*__pwrule_end*/
