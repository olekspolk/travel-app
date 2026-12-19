// `/` needs a route of its own. It has no tab, so the tabs open Search, the first one, in its place.
import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/search" />;
}
