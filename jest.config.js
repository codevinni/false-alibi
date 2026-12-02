module.exports = {
  preset: '@react-native/jest-preset',
  moduleNameMapper: {
    '\\.(wav|mp3|ogg|m4a|ttf|otf)$': '<rootDir>/__mocks__/fileMock.js',
  },
};
