# Andrea y Luis

Invitación privada y panel de gestión en Angular 18. Este repositorio contiene únicamente el frontend. El backend compartido controla el acceso a cada boda.

## Desarrollo

Con Node 22, ejecutar `npm ci` y `ng serve`. El servidor escucha en http://127.0.0.1:4200. La raíz solicita el código de invitación. El panel está en `/admin`.

El proxy local apunta a producción. No enviar formularios de prueba ni incluir datos reales en el repositorio.

## Verificación

- `npm test -- --watch=false --browsers=ChromeHeadless`
- `npm run build`

## GitHub Pages

La compilación utiliza la ruta base del proyecto y copia el documento de entrada a `404.html` para abrir enlaces directos. No incluir un CNAME de otra boda.

El alojamiento estático no concede acceso a la API. El origen público debe estar autorizado por el backend. El panel requiere HTTPS y un dominio del mismo sitio que la API para sus cookies de sesión.
