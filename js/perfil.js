$(document).ready(function () {
    // Obtener ID de profesor desde la URL
    const params = new URLSearchParams(window.location.search);
    const profesorId = params.get('id'); // Busca ID

    if (!profesorId) {
        // Mostrar error si no existe el ID
        $('#perfil-header').html('<p class="text-danger">Error: No se especificó un profesor.</p>');
        $('#card-view-container').empty(); 
        return;
    }

    // --- 2. Hacer Fetch al Backend para obtener los datos del perfil ---
    fetch(`http://localhost:3000/api/profesores/${profesorId}?t=` + new Date().getTime())
        .then(response => {
            if (!response.ok) {
                throw new Error('Profesor no encontrado o error en el servidor');
            }
            return response.json();
        })
        .then(data => {
           

            // Muestra detalles del profesor
            const detalles = data.detalles;
            const reseñas = data.reseñas;

            // Calcula el promedio general del profesor (si hay reseñas)
            let promedioGeneral = 0;
            if (reseñas.length > 0) {
                 const todasLasCalificaciones = reseñas.flatMap(r =>
                    Object.values(r.calificaciones).filter(v => v !== null).map(Number)
                 );
                 const sumaTotal = todasLasCalificaciones.reduce((acc, val) => acc + val, 0);
                 promedioGeneral = sumaTotal / todasLasCalificaciones.length;
            }

            // Actualiza el div #perfil-header
            $('#perfil-header').html(`
                <h2>${detalles.nombre_completo}</h2>
                <p class="lead text-muted">${detalles.facultad}</p>
                ${reseñas.length > 0 ? `
                    <div class="mb-2">
                        ${generarEstrellas(promedioGeneral)}
                        <span class="ms-2 fw-bold h4">${promedioGeneral.toFixed(1)}</span>
                        <span class="text-muted">(${reseñas.length} ${reseñas.length === 1 ? 'reseña' : 'reseñas'})</span>
                    </div>
                ` : '<p class="text-muted">Aún no hay reseñas para este profesor.</p>'}
                <hr>
            `);

            // 4. Mostrar las Reseñas del Profesor
            if (typeof mostrarReseñas === 'function') {
                mostrarReseñas(reseñas); 
            } else {
                 console.error("Error: La función mostrarReseñas() no está definida. Asegúrate de cargar scrips.js primero.");
                 $('#card-view-container').html('<p class="text-danger text-center">Error al cargar la función para mostrar reseñas.</p>');
            }

        })
        .catch(error => {
            console.error('Error al cargar el perfil del profesor:', error);
            $('#perfil-header').html(`<p class="text-danger text-center">Error al cargar el perfil: ${error.message}</p>`);
            $('#card-view-container').empty();
        });

}); 