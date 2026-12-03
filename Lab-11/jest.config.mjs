/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  moduleFileExtensions: ['ts', 'js', 'json'],
  testRegex: '.*\\.(spec|e2e-spec)\\.ts$',
  transform: {
    '^.+\\.ts$': ['ts-jest', { useESM: true, tsconfig: 'tsconfig.spec.json' }],
  },
  extensionsToTreatAsEsm: ['.ts'],
  // Імпорти з розширенням .js (ESM NodeNext) -> файли .ts
  moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
  globalSetup: '<rootDir>/test/global-setup.mjs',
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/main.ts',
    '!src/app.setup.ts',
    '!src/**/*.module.ts',
    '!src/**/entities/*.ts',
    '!src/database/**/*.ts',
    '!src/**/*.spec.ts',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
};
