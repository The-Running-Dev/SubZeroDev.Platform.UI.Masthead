// The S2.6 / S2.7 href corpus, shared by the core and React tests (S2.8).
export const admitted = [
  "https://a.example/", "HTTPS://a.example/x?y#z", "http://a.example", "mailto:a@example.com",
  "MAILTO:a@example.com", "/", "/x/y", "./", "./x", "../x", ".", "..", "?q=1", "#section",
];
export const rejected = [
  "", " /x", "/x ", "\t/x", "/x\n", "java\tscript:alert(1)", "/\\host", "\\\\host", "//host", "///host",
  "https:host", "https:/host", "javascript:alert(1)", "JavaScript:x", "data:text/html,x", "blob:x",
  "ftp://a.example", "about/", "x:y", "https://", "/x\u0000y", "/x\u007fy",
];
