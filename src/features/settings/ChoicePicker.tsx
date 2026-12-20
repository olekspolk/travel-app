import { Picker, Text } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { useTranslation } from 'react-i18next';

import { choose, selectPreferences, useAppDispatch, useAppSelector } from '@/store';

/** The settings that are one of a few values. */
type Setting = 'appearance' | 'language' | 'currency';
type ValueOf<Name extends Setting> = ReturnType<typeof selectPreferences>[Name];

/** The system's picker for one setting, which applies the choice at once. */
export function ChoicePicker<Name extends Setting>({
  setting,
  values,
  look,
}: {
  setting: Name;
  values: readonly ValueOf<Name>[];
  look: 'segmented' | 'menu';
}) {
  const { t } = useTranslation('settings');
  const { [setting]: chosen } = useAppSelector(selectPreferences);
  const dispatch = useAppDispatch();
  const nameOf = (each: Setting | ValueOf<Setting>) => t(each);
  return (
    <Picker
      testID={setting}
      label={nameOf(setting)}
      selection={chosen}
      onSelectionChange={(value) => {
        dispatch(choose({ [setting]: value }));
      }}
      modifiers={[pickerStyle(look)]}
    >
      {values.map((value) => (
        <Text key={value} modifiers={[tag(value)]}>
          {nameOf(value)}
        </Text>
      ))}
    </Picker>
  );
}
