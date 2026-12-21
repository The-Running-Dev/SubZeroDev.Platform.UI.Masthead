// The href corpus of S2.6 and S2.7, shared by every test that runs a renderer over it.
export const admittedHrefs = [
  "https://a.example/", "HTTPS://a.example/x?y#z", "http://a.example", "mailto:a@example.com", "MAILTO:a@example.com",
  "/", "/x/y", "./", "./x", "../x", ".", "..", "?q=1", "#section",
];

export const rejectedHrefs = [
  "", " /x", "/x ", "\t/x", "/x\n", "java\tscript:alert(1)", "/\\host", "\\\\host", "//host", "///host",
  "https:host", "https:/host", "javascript:alert(1)", "JavaScript:x", "data:text/html,x", "blob:x",
  "ftp://a.example", "about/", "x:y", "https://", "/x\u0000", "/x\u007f",
];
