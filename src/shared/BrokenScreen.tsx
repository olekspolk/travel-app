import { type ErrorBoundaryProps, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Message } from './Message';

/** What a screen shows once it has broken: a way to open it afresh (docs/specs/app-shell.md). */
export function BrokenScreen({ retry }: ErrorBoundaryProps) {
  const { t } = useTranslation('shared');
  return (
    <>
      {/* The screen may have broken before it had a title: the bar would show the route's name. */}
      <Stack.Screen options={{ title: '' }} />
      <Message text={t('broken')} action={{ label: t('tryAgain'), onPress: retry }} />
    </>
  );
}
