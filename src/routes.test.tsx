import { renderRouter, screen } from 'expo-router/testing-library';

test('the app opens on the home screen', async () => {
  await renderRouter('./src/app');

  expect(screen).toHavePathname('/');
  expect(screen.getByText('Travel')).toBeOnTheScreen();
});
