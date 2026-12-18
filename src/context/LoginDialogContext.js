import { createContext, useContext } from 'react';

export const LoginDialogContext = createContext(null);

export function useOpenLogin() {
  const openLogin = useContext(LoginDialogContext);
  if (!openLogin) throw new Error('useOpenLogin debe usarse dentro de LoginDialogContext');
  return openLogin;
}
