import { Host, Picker, Text } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import { useTranslation } from 'react-i18next';

import type { Order } from './offer-order';

const ORDERS: Order[] = ['best', 'cheapest', 'fastest'];

const isOrder = (value: unknown): value is Order => ORDERS.some((order) => order === value);

/** The system's segmented control for Best, Cheapest and Fastest. */
export function OrderPicker({
  order,
  onChange,
}: {
  order: Order;
  onChange: (order: Order) => void;
}) {
  const { t } = useTranslation('search');
  return (
    <Host matchContents={{ vertical: true }}>
      <Picker
        testID="offer-order"
        label={t('order')}
        selection={order}
        onSelectionChange={(selection) => {
          if (isOrder(selection)) onChange(selection);
        }}
        modifiers={[pickerStyle('segmented')]}
      >
        {ORDERS.map((each) => (
          <Text key={each} modifiers={[tag(each)]}>
            {t(each)}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}
