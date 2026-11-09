// Dilim 12: arayüz kod sağlığı. Kullanım: cd ui-src && python3 build.py ... ; npm i eslint@9 globals ; (echo "(() => {"; cat app/*.js) > /tmp/app.js ; eslint
// CI'da .github/workflows/guvenlik.yml içinde çalışır (bkz. docs/KOD-SAGLIGI.md).
const globals = require("globals");
module.exports = [{
  files: ["**/app.js"],
  languageOptions: { ecmaVersion: 2023, sourceType: "script", globals: { ...globals.browser, JSZip: "readonly", XLSX: "readonly", ExcelJS: "readonly", initSqlJs: "readonly" } },
  rules: { "no-unused-vars": ["error", { args: "none", caughtErrors: "none" }], "no-undef": "error" }
}];
