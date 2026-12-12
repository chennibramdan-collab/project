# BinaScan — منصة فحص المباني

## بيانات الدخول التجريبية

جميع الحسابات تستخدم نفس كلمة المرور: `BinaScan2026!`

| الدور | البريد الإلكتروني | الوصف |
|------|-------------------|-------|
| particulier | particulier@test.com | مالك مباني — يصرّح بالعيوب |
| technicien | technicien@test.com | فني — ينفذ المعاينات والقياسات |
| ingenieur | ingenieur@test.com | مهندس — يكتب ويوقّع التقارير |
| gestionnaire | gestionnaire@test.com | مدير منظمة — يدير المباني ويعيّن المعاينات |
| entreprise | entreprise@test.com | شركة — تنفذ الإصلاحات |
| admin | admin@test.com | مدير نظام — يدير المستخدمين والأدوار |

## البيانات التجريبية المتوفرة

- منظمة واحدة: شركة الإسكان الحديث
- 4 مباني (2 للمالك الخاص، 2 للمنظمة)
- 5 عيوب بأولويات وحالات مختلفة
- 3 معاينات (مكتملة، جارية، معيّنة)
- قياسات معاينة
- 3 تقارير (موقّع، مسودة، قيد المراجعة)
- 3 إصلاحات (جاري، معلّق، مكتمل)
- 5 سجلات تدقيق

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
