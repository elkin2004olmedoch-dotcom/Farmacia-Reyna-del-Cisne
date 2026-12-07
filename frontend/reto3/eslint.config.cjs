const {configs} = require('@eslint/js');
module.exports = [
  configs.recommended,
  {files: ['frontend/reto3/**/*.{js,mjs,cjs}'], languageOptions: {
    globals: {globalThis: 'readonly', window: 'readonly', FormData: 'readonly', TEMPLATES: 'readonly'}
  }},
  {files: ['frontend/reto3/**/*.cjs'], languageOptions: {globals: {__dirname: 'readonly'}}}
];
