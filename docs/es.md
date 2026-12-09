# Nikobus

Controle su instalación Niko **Nikobus** (luces, reguladores y persianas) desde Gladys, en local: sin nube ni cuenta.

## Requisitos

- Una interfaz Nikobus **PC-Link** conectada a una **pasarela serie a TCP** de su red doméstica (cualquier pasarela que exponga el puerto serie del PC-Link como socket TCP). Anote su dirección IP y su puerto TCP.
- La dirección hexadecimal de 4 dígitos de cada módulo a controlar (impresa en el módulo o mostrada por el software Niko).

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **Nikobus** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

En la pestaña **Configuración**:

- **Dirección de la pasarela** y **Puerto de la pasarela**: dónde escucha la pasarela (puerto 9999 por defecto).
- **Módulos**: un módulo por línea (o separados por `;`), escrito `DIRECCIÓN:tipo:Nombre[:salidas]`. El tipo es `switch` (relé), `dimmer` o `shutter`. Las salidas van de 1 a 6 (por defecto: 6 en un switch, 2 en un regulador, 3 en una persiana). Ejemplo: `A1B2:switch:Salón:4;C3D4:shutter:Persianas`.

Guarde y use **Probar la conexión**. Una entrada no válida se ignora y el motivo queda en los registros.

## Uso

Cada módulo aparece como dispositivo en la pestaña Descubrimiento: un interruptor por salida, una luz con brillo por salida de regulador, un estado de persiana por salida de persiana (1 abierta, 0 parada, -1 cerrada). Los estados se leen al conectar la pasarela, tras cada pulsación de botón y una vez por minuto.

## Escenas y paneles

- **Disparador «Botón Nikobus pulsado»**: se activa con cada pulsación de un botón de pared visto en el bus; filtro por dirección del botón (6 dígitos hex); la dirección es una variable de la escena.
- **Disparador «Conexión con la pasarela Nikobus modificada»**: se activa cuando la conexión con la pasarela se establece o se pierde.
- **Acción «Actualizar estados Nikobus»**: vuelve a leer cada módulo; devuelve el número de módulos leídos.
- **Acción «Controlar una salida Nikobus»**: encender / apagar (interruptor, regulador) o abrir / cerrar / detener (persiana) una salida de un módulo elegido; devuelve si el comando se aplicó.
- **Widget «Estado Nikobus»**: conexión con la pasarela, número de módulos, último botón pulsado y un botón de actualización.

## Limitaciones

- La capa del protocolo PC-Link se basa en la documentación de la comunidad y no está validada en todas las instalaciones: informe de cualquier módulo que no responda.
- Solo están disponibles las 6 primeras salidas de un módulo.
- Los botones se ven a través del bus: un botón debe estar programado en el PC-Link para ser notificado.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/gboulvin/gladys-nikobus/issues).
