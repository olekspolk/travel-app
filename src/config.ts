function required(name: string, value: string | undefined): string {
  if (value === undefined || value === '') {
    throw new Error(`${name} is not set: add it to .env.local (see .env).`);
  }
  return value;
}

// Expo inlines EXPO_PUBLIC_* only when read as `process.env.NAME`, so each one is spelled out.
export const config = {
  apiUrl: required('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL),
  socketUrl: required('EXPO_PUBLIC_SOCKET_URL', process.env.EXPO_PUBLIC_SOCKET_URL),
};
