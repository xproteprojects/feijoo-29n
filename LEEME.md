# Feijóo 29N: cómo publicar la web

La página se actualiza sola a las 7:17, 12:17, 17:17 y 21:17 (hora de Madrid en invierno, una hora más tarde en verano). GitHub puede retrasar alguna actualización. No usa inteligencia artificial ni necesita claves.

## Publicarla

1. Crea una cuenta en https://github.com.
2. En Settings > Emails, activa «Keep my email addresses private», para que tu correo no salga en el proyecto.
3. Crea un repositorio nuevo, **Public**, por ejemplo `feijoo-29n`. El nombre y tu usuario formarán la dirección de la web.
4. Pulsa «uploading an existing file» y arrastra **todo lo que hay dentro** de esta carpeta, incluida `.github`. Pulsa «Commit changes».
5. Comprueba que en la lista de archivos aparece `.github/workflows/actualizar.yml`. Sin él no hay actualizaciones.
6. En Settings > Pages > Source, elige **GitHub Actions**.
7. En la pestaña Actions > «Actualizar y publicar», pulsa **Run workflow**.

La primera publicación, la del punto 4, puede salir en rojo. Es normal: faltaba el punto 6. Cuando la del punto 7 salga en verde, la web estará en `https://TU-USUARIO.github.io/feijoo-29n/`.

## Lo que se cambia a mano

El calendario, los votos y los escaños están en `sitio/a-mano.json`. Ábrelo en GitHub, pulsa el lápiz, cambia lo necesario y guarda. La web se publica de nuevo sola.

- **Votos** (`votes`): en `s`, pon `"si"` (a favor), `"no"` (no lo apoya) o `"nd"` (sin voto anunciado). Cambia también la fecha de `votesAt`.
- **Calendario** (`timeline`): añade una línea por hito, en orden, con la fecha escrita como `"29 dic"` o `"11–13 ene"`. El hito actual se marca solo, según la fecha.
- Todas las líneas de una lista terminan en coma, menos la última.

## Después

- **Si una actualización falla**, la web sigue mostrando las últimas noticias buenas. El motivo aparece en Actions. Si pasa más de un día, la propia página avisa a los visitantes.
- **Quitar una noticia**: bórrala de `sitio/datos.json`.
- **Pararla**: Actions > «Actualizar y publicar» > menú «…» > Disable workflow.
- **Cambiar los periódicos**: la lista está al principio de `actualizar.py`.
