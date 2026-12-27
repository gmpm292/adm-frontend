/** Mensajes para los errores del backend al comprobar un código de 2FA */
const MESSAGES = [
  [
    /Invalid 2FA code/i,
    "El código no es correcto o ya caducó. Escribe el que muestra ahora la aplicación.",
  ],
  [
    /code already used/i,
    "Ese código ya se usó. Espera a que la aplicación muestre uno nuevo.",
  ],
  [
    /Too many 2FA attempts/i,
    "Demasiados códigos incorrectos. Espera 15 minutos y vuelve a intentarlo.",
  ],
  [
    /already configured/i,
    "La verificación en dos pasos ya está activada en esta cuenta.",
  ],
  [
    /don't have a secret code/i,
    "La verificación no está preparada. Cierra y vuelve a empezar.",
  ],
  [
    /Only one 2FA code per request/i,
    "Se envió más de un código a la vez. Inténtalo de nuevo.",
  ],
  [
    /Two-factor authentication required/i,
    "Tu sesión necesita el código de verificación. Vuelve a iniciar sesión.",
  ],
];

/** El error del backend en palabras del usuario */
export const getTwoFactorErrorMessage = (
  error,
  fallback = "No se pudo completar la operación. Inténtalo de nuevo.",
) => {
  if (error?.networkError) {
    return "No se pudo conectar con el servidor. Inténtalo de nuevo.";
  }
  const text = [
    error?.message,
    ...(error?.graphQLErrors ?? []).map((e) => e.message),
  ].join(" ");
  return MESSAGES.find(([pattern]) => pattern.test(text))?.[1] ?? fallback;
};

/** Si el 2FA ya quedó configurado (p. ej. en otro intento) */
export const isAlreadyConfiguredError = (error) =>
  /already configured/i.test(
    [error?.message, ...(error?.graphQLErrors ?? []).map((e) => e.message)].join(
      " ",
    ),
  );
