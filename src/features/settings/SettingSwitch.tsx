import { Toggle } from '@expo/ui/swift-ui';
import { useTranslation } from 'react-i18next';

import { choose, selectPreferences, useAppDispatch, useAppSelector } from '@/store';

/** The system's switch for one setting that is on or off, which applies the choice at once. */
export function SettingSwitch({
  setting,
  onSwitchedOff,
}: {
  setting: 'haptics' | 'priceDrops' | 'holdReminders';
  onSwitchedOff?: () => Promise<void>;
}) {
  const { t } = useTranslation('settings');
  const { [setting]: isOn } = useAppSelector(selectPreferences);
  const dispatch = useAppDispatch();
  return (
    <Toggle
      testID={setting}
      label={t(setting)}
      isOn={isOn}
      onIsOnChange={(value) => {
        dispatch(choose({ [setting]: value }));
        if (!value) void onSwitchedOff?.();
      }}
    />
  );
}
