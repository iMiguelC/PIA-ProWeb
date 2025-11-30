$(document).ready(function () {
    // Comprobación si existe usuario logueado en la sesión
    const usuarioGuardado = sessionStorage.getItem('usuarioLogueado');
    if (usuarioGuardado) {
        actualizarUIUsuario(JSON.parse(usuarioGuardado));
    }

    // Lógica de protección del foro
    if (window.location.pathname.includes('foro.html')) {
        const usuario = JSON.parse(sessionStorage.getItem('usuarioLogueado'));

        if (!usuario) {
            // Si no hay usuario, lo redirigimos
            alert('Necesitas iniciar sesión para acceder al foro.');
            window.location.href = '../index.html';
        } else {
            // Si el usuario está logueado, permite continuar al sitio
            console.log(`Acceso permitido al foro para: ${usuario.nombre}`);
        }
    }

    // Variable para guardar reseñas
    let reseñasCargadas = [];

    // Lógica para el modo oscuro
    const themeToggle = $('#theme-toggle');
    if (themeToggle.length) {
        const htmlElement = $('html');

        const applyTheme = (theme) => {
            htmlElement.attr('data-bs-theme', theme);
            const icon = theme === 'dark' ? 'fa-sun' : 'fa-moon';
            themeToggle.html(`<i class="fas ${icon}"></i>`);
        };

        const savedTheme = localStorage.getItem('theme')
            || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

        applyTheme(savedTheme);

        themeToggle.on('click', function () {
            const currentTheme = htmlElement.attr('data-bs-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            applyTheme(newTheme);
            localStorage.setItem('theme', newTheme);
        });
    }

    // Lógica para Rankings
    const rankingsTable = $('#rankings-table-body');
    if (rankingsTable.length) {
        const facultyFilter = $('#faculty-filter');
        const categoryFilter = $('#ranking-filter');

        // Fetch que obtiene los datos
        fetch('http://localhost:3000/api/reviews-completas?t=' + new Date().getTime())
            .then(response => response.json())
            .then(reseñasGuardadas => {

                // Lógia de Rankings dentro del .then

                function calcularYMostrarRanking() {
                    const facultadSeleccionada = facultyFilter.val();
                    const categoriaSeleccionada = categoryFilter.val();

                    // Muestra las reseñas guardadas que provienen del fetch
                    const reseñasFiltradas = facultadSeleccionada === 'todas'
                        ? reseñasGuardadas
                        : reseñasGuardadas.filter(r => r.facultad === facultadSeleccionada);

                    const profesores = {};
                    reseñasFiltradas.forEach(r => {
                        // Creación de ID única considerando Nombre y Facultad del profesor
                        const profIdUnico = r.nombre_completo + r.facultad;

                        if (!profesores[profIdUnico]) {
                            profesores[profIdUnico] = {
                                id_profesor: r.id_profesor,
                                nombre: r.nombre_completo,
                                facultad: r.facultad,
                                materias: new Set(),
                                calificaciones: []
                            };
                        }
                        profesores[profIdUnico].calificaciones.push(r.calificaciones);
                        if (r.nombre_materia) {
                            profesores[profIdUnico].materias.add(r.nombre_materia);
                        }
                    });

                    const rankingData = Object.values(profesores).map(p => {
                        let promedio;
                        // Obtiene el ID del profesor guardado anteriormente
                        const idProfesor = p.id_profesor;

                        if (categoriaSeleccionada === 'general') {
                            // Cálculo del promedio general
                            const todasLasCalificaciones = p.calificaciones.flatMap(c =>
                                Object.values(c).filter(v => v !== null).map(Number)
                            );
                            const suma = todasLasCalificaciones.reduce((acc, val) => acc + val, 0);
                            promedio = todasLasCalificaciones.length > 0 ? suma / todasLasCalificaciones.length : 0;
                        } else {
                            // Cálculo del promedio para cada categoría específica de entre todas las disponibles que se utilizan para el promedio general
                            const calificacionesDeCategoria = p.calificaciones // Arreglo de objetos
                                .map(califObj => califObj[categoriaSeleccionada]) // Extrae el valor de la categoría seleccionada de cada objeto
                                .filter(valor => valor !== null && !isNaN(Number(valor))) // Filtra null
                                .map(Number); // Convierte los valores válidos a número

                            if (calificacionesDeCategoria.length > 0) {
                                const suma = calificacionesDeCategoria.reduce((acc, val) => acc + val, 0);
                                promedio = suma / calificacionesDeCategoria.length;
                            } else {
                                promedio = 0; // Promedio de 0 si no hay calificaciones válidas
                            }
                        }
                        const materiasStr = Array.from(p.materias).join(', ');

                        // Función que devuelve con el id_profesor junto con todos los datos guardados
                        return { ...p, id_profesor: idProfesor, promedio, materias: materiasStr };
                    });

                    // Ordena por promedio
                    rankingData.sort((a, b) => b.promedio - a.promedio);
                    dibujarRanking(rankingData);
                }

                function dibujarRanking(data) {
                    rankingsTable.empty();

                    if (data.length === 0) {
                        rankingsTable.html('<tr><td colspan="5" class="text-center">No hay suficientes datos para este filtro.</td></tr>');
                        return;
                    }

                    data.forEach((profesor, index) => {
                        let rankClass = '';
                        let rankIcon = '';

                        if (index === 0) { rankClass = 'rank-gold'; rankIcon = '<i class="fas fa-trophy rank-icon" style="color: #FFD700;"></i>'; }
                        else if (index === 1) { rankClass = 'rank-silver'; rankIcon = '<i class="fas fa-medal rank-icon" style="color: #C0C0C0;"></i>'; }
                        else if (index === 2) { rankClass = 'rank-bronze'; rankIcon = '<i class="fas fa-award rank-icon" style="color: #CD7F32;"></i>'; }

                        const fila = `
                        <tr class="${rankClass}">
                            <th scope="row">${rankIcon}${index + 1}</th>
                            <td class="text-start">
                              <a href="profesor.html?id=${profesor.id_profesor}" class="text-decoration-none">
                                ${profesor.nombre}
                            </a>
                            </td>
                            <td>${profesor.facultad}</td>
                            <td>${profesor.materias || 'No especificada'}</td>
                            <td><span class="fw-bold">${profesor.promedio.toFixed(2)}</span></td>
                        </tr>
                    `;
                        rankingsTable.append(fila);
                    });
                }

                facultyFilter.on('change', calcularYMostrarRanking);
                categoryFilter.on('change', calcularYMostrarRanking);


                calcularYMostrarRanking();

            })
            .catch(error => {
                console.error('Error al cargar reseñas para rankings:', error);
                $('#rankings-table-body').html('<tr><td colspan="5" class="text-center text-danger">No se pudieron cargar los datos de rankings.</td></tr>');
            });

    }

    // Lógica para página de reseñas
    const cardViewContainer = $('#card-view-container');
    if (cardViewContainer.length) {
        const listViewContainer = $('#list-view-container');
        const toggleCardsBtn = $('#view-toggle-cards');
        const toggleListBtn = $('#view-toggle-list');

        toggleCardsBtn.on('click', function () {
            cardViewContainer.removeClass('d-none');
            listViewContainer.addClass('d-none');
            $(this).addClass('active');
            toggleListBtn.removeClass('active');
        });

        toggleListBtn.on('click', function () {
            listViewContainer.removeClass('d-none');
            cardViewContainer.addClass('d-none');
            $(this).addClass('active');
            toggleCardsBtn.removeClass('active');
        });


        if (!window.location.pathname.includes('profesor.html')) {
            cargarYMostrarReseñas();
        }

    }

    // Lógica para guardar reseñas con Fetch
    const reviewForm = $('#review-form');
    if (reviewForm.length) {
        reviewForm.on('submit', function (evento) {
            evento.preventDefault();

            const calificaciones = {};
            const nombresDeCategorias = ['claridad', 'dificultad', 'ayuda', 'puntual', 'justa', 'retro', 'carisma', 'respeto', 'participacion', 'sexy'];
            nombresDeCategorias.forEach(nombre => {
                const valor = $(`input[name="${nombre}"]:checked`).val();
                calificaciones[nombre] = valor ? Number(valor) : null;
            });

            // Manda la nueva reseña al backend
            const nuevaReseña = {
                nombreProfesor: $('#profesor-nombre').val(),
                facultad: $('#profesor-facultad').val(),
                materia: $('#profesor-materia-text').val(),
                comentario: $('#comentario').val(),
                calificaciones: calificaciones
            };


            fetch('http://localhost:3000/api/reviews?t=' + new Date().getTime(), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(nuevaReseña)
            })
                .then(response => {
                    if (!response.ok) {
                        throw new Error('Error al guardar la reseña');
                    }
                    return response.json();
                })
                .then(data => {
                    alert('¡Reseña guardada exitosamente!');
                    bootstrap.Modal.getInstance($('#addReviewModal')[0]).hide();
                    reviewForm[0].reset();

                    // Recarga las reseñas disponibles desde el servidor
                    cargarYMostrarReseñas();
                })
                .catch(error => {
                    console.error('Error:', error);
                    alert('Hubo un error al guardar la reseña. Inténtalo de nuevo.');
                });
        });
    }

    // Lógica para el Login
    const loginView = $('#login-view');
    const registerView = $('#register-view');
    const modalTitle = $('#modal-title');

    $('#show-register-view').on('click', function (e) {
        e.preventDefault();
        loginView.addClass('d-none');
        registerView.removeClass('d-none');
        modalTitle.text('Crear Nueva Cuenta');
    });

    $('#show-login-view').on('click', function (e) {
        e.preventDefault();
        registerView.addClass('d-none');
        loginView.removeClass('d-none');
        modalTitle.text('Iniciar Sesión');
    });

    $('#register-form').on('submit', function (e) {
        e.preventDefault();
        const datosUsuario = {
            nombre_usuario: $('#register-usuario').val(),
            contraseña: $('#register-contraseña').val()
        };
        fetch('http://localhost:3000/api/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datosUsuario)
        })
            .then(response => response.json().then(data => ({ ok: response.ok, data })))
            .then(({ ok, data }) => {
                if (!ok) throw new Error(data.message);
                alert('¡Registro exitoso! Ahora puedes iniciar sesión.');
                $('#show-login-view').click();
                $('#register-form')[0].reset();
            })
            .catch(error => alert(`Error en el registro: ${error.message}`));
    });

    $('#login-form').on('submit', function (e) {
        e.preventDefault();
        const datosUsuario = {
            nombre_usuario: $('#login-usuario').val(),
            contraseña: $('#login-contraseña').val()
        };
        fetch('http://localhost:3000/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(datosUsuario)
        })
            .then(response => response.json().then(data => ({ ok: response.ok, data })))
            .then(({ ok, data }) => {
                if (!ok) throw new Error(data.message);

                // 1. Guarda al usuario en la sesión del navegador
                sessionStorage.setItem('usuarioLogueado', JSON.stringify(data.usuario));

                // 2. Actualiza la UI para mostrar "Bienvenido" y "Logout"
                actualizarUIUsuario(data.usuario);

                bootstrap.Modal.getInstance($('#loginRegisterModal')[0]).hide();
            })
            .catch(error => alert(`Error al iniciar sesión: ${error.message}`));
    });

    // Lógica que autocompleta al profesor
    const profesornombreInput = $('#profesor-nombre');
    const sugerenciasDiv = $('#sugerencias-profesor');

    profesornombreInput.on('input', function () {
        const query = $(this).val();


        const facultad = $('#profesor-facultad').val();

        if (query.length < 3 || facultad === 'Selecciona una facultad...') {
            sugerenciasDiv.empty().hide();
            return;
        }

        // Envía la facultad en el fetch
        fetch(`http://localhost:3000/api/profesores/buscar?nombre=${query}&facultad=${facultad}`)
            .then(response => response.json())
            .then(data => {
                sugerenciasDiv.empty();

                if (data.length > 0) {
                    sugerenciasDiv.show();
                    data.forEach(profesor => {
                        const item = $(`<a href="#" class="list-group-item list-group-item-action">${profesor.nombre_completo}</a>`);

                        item.on('click', function (e) {
                            e.preventDefault();
                            profesornombreInput.val(profesor.nombre_completo);
                            sugerenciasDiv.empty().hide();
                        });

                        sugerenciasDiv.append(item);
                    });
                } else {
                    sugerenciasDiv.empty().hide();
                }
            })
            .catch(error => {
                console.error('Error al buscar profesor:', error);
                sugerenciasDiv.empty().hide();
            });
    });

    $(document).on('click', function (e) {
        if (!$(e.target).closest('#profesor-nombre').length) {
            sugerenciasDiv.empty().hide();
        }
    });

    // Lógica que autocompleta la materia
    const materiaNombreInput = $('#profesor-materia-text');
    const sugerenciasMateriaDiv = $('#sugerencias-materia');

    materiaNombreInput.on('input', function () {
        const query = $(this).val();
        const facultad = $('#profesor-facultad').val();

        if (query.length < 3 || facultad === 'Selecciona una facultad...') {
            sugerenciasMateriaDiv.empty().hide();
            return;
        }

        // Llama al nuevo endpoint del backend
        fetch(`http://localhost:3000/api/materias/buscar?nombre=${query}&facultad=${facultad}`)
            .then(response => response.json())
            .then(data => {
                sugerenciasMateriaDiv.empty();

                if (data.length > 0) {
                    sugerenciasMateriaDiv.show();
                    data.forEach(materia => {
                        const item = $(`<a href="#" class="list-group-item list-group-item-action">${materia.nombre_materia}</a>`);

                        item.on('click', function (e) {
                            e.preventDefault();
                            materiaNombreInput.val(materia.nombre_materia);
                            sugerenciasMateriaDiv.empty().hide();
                        });

                        sugerenciasMateriaDiv.append(item);
                    });
                } else {
                    sugerenciasMateriaDiv.empty().hide();
                }
            })
            .catch(error => {
                console.error('Error al buscar materia:', error);
                sugerenciasMateriaDiv.empty().hide();
            });
    });


    $(document).on('click', function (e) {
        if (!$(e.target).closest('#profesor-materia-text').length) {
            sugerenciasMateriaDiv.empty().hide();
        }
    });
});

// Función que carga las reseñas desde el servidor
function cargarYMostrarReseñas() {
    fetch('http://localhost:3000/api/reviews-completas?t=' + new Date().getTime())
        .then(response => response.json())
        .then(data => {
            reseñasCargadas = data;
            mostrarReseñas(reseñasCargadas);
        })
        .catch(error => {
            console.error('Error al cargar reseñas:', error);
            $('#card-view-container').html('<p class="text-center text-danger">No se pudieron cargar las reseñas.</p>');
        });
}


// Funciones auxiliares

// Función de la barra de navegación para el login
function actualizarUIUsuario(usuario) {

    const loginBtn = $('.login-btn');

    const userControls = $('#user-controls');

    if (usuario) {
        // Si hay un usuario, oculta el botón de Login
        loginBtn.hide();

        userControls.html(`
            <span class="navbar-text me-2">
                ¡Hola, ${usuario.nombre}!
            </span>
            <button id="logout-btn" class="btn btn-outline-secondary btn-sm">Cerrar Sesión</button>
        `);
    } else {
        // Si no hay usuario, muestra el botón de Login
        loginBtn.show();
        userControls.empty();
    }
}

// Lógica para el botón de Logout 
$(document).on('click', '#logout-btn', function () {
    // Limpia la sesión
    sessionStorage.removeItem('usuarioLogueado');
    // Actualiza la UI a su estado "no logueado"
    actualizarUIUsuario(null);

    window.location.reload();
});


// Reseñas
function mostrarReseñas(reseñas) {
    const usuarioLogueado = JSON.parse(sessionStorage.getItem('usuarioLogueado'));
    const esAdminOMod = usuarioLogueado && (usuarioLogueado.rol === 'admin' || usuarioLogueado.rol === 'moderador');
    const cardView = $('#card-view-container');
    const listView = $('#list-view-container');
    if (!cardView.length) return;
    cardView.empty();
    listView.empty();

    if (reseñas.length === 0) {
        cardView.html('<p class="text-center col-12">No hay reseñas guardadas. ¡Sé el primero en agregar una!</p>');
        return;
    }

    reseñas.forEach(reseña => {
        const valoresCalificaciones = Object.values(reseña.calificaciones).filter(v => v !== null).map(Number);
        const suma = valoresCalificaciones.reduce((acc, val) => acc + val, 0);
        const promedio = valoresCalificaciones.length > 0 ? (suma / valoresCalificaciones.length) : 0;
        const estrellasHTML = generarEstrellas(promedio);

        const cardHTML = `
        <div class="col-md-6 col-lg-4 mb-4">
            <div class="card h-100">
                <div class="card-body d-flex flex-column">
                    
                    <h5 class="card-title">
                    <a href="profesor.html?id=${reseña.id_profesor}" class="text-decoration-none">
                    ${reseña.nombre_completo}
                    </a>
                    </h5>
                    
                    <h6 class="card-subtitle mb-1 text-muted">${reseña.facultad}</h6>
                    <p class="text-secondary mb-2"><strong>Materia:</strong> ${reseña.nombre_materia || 'No especificada'}</p>
                    
                    <div class="mb-2 view-review-details" data-bs-toggle="modal" data-bs-target="#reviewDetailModal" data-id="${reseña.id_reseña}">
                        ${estrellasHTML}
                        <span class="ms-2 fw-bold">${promedio.toFixed(1)}</span>
                    </div>

                    <p class="card-text card-text-truncate view-review-details" data-bs-toggle="modal" data-bs-target="#reviewDetailModal" data-id="${reseña.id_reseña}">
                        "${reseña.comentario}"
                    </p>

                    ${reseña.total_respuestas > 0 ? `
                        <div class="mt-2">
                            <small class="text-muted">${reseña.total_respuestas} ${reseña.total_respuestas === 1 ? 'respuesta' : 'respuestas'}...</small>
                        </div>` : ''}

                    <div class="d-flex justify-content-between align-items.center mt-auto pt-3">
                        <button class="btn btn-sm btn-outline-primary btn-like" data-id="${reseña.id_reseña}">
                            <i class="fas fa-thumbs-up"></i> <span>${reseña.likes || 0}</span>
                        </button>
                        <a href="#" class="card-link btn-reply" data-id="${reseña.id_reseña}">Responder</a>
                        ${esAdminOMod ? `
                            <button class="btn btn-sm btn-outline-danger ms-2 btn-delete-review" data-id="${reseña.id_reseña}" title="Eliminar Reseña">
                            <i class="fas fa-trash-alt"></i>
                            </button>
                            ` : ''
            }
                    </div>
                </div>
            </div>
        </div>`;

        cardView.append(cardHTML);

        // Vista de lista
        const listHTML = `
        <div class="list-group-item list-group-item-action"> 
            <div class="d-flex justify-content-between align-items-center">
                <div class="flex-grow-1 me-3"> 
                    
                    <h5 class="mb-1 profesor-link" data-profesor-id="${reseña.id_profesor}" style="cursor: pointer; color: var(--bs-link-color);">
                        ${reseña.nombre_completo}
                    </h5>
                   
                    <small class="text-muted d-block">${reseña.facultad}</small>
                    <small class="text-muted"><strong>Materia:</strong> ${reseña.nombre_materia || 'No especificada'}</small>
                    
                </div>
                <div class="text-end view-review-details" data-bs-toggle="modal" data-bs-target="#reviewDetailModal" data-id="${reseña.id_reseña}" style="cursor: pointer;">
                    ${estrellasHTML}
                    <span class="ms-2 fw-bold">${promedio.toFixed(1)}</span>
                    ${esAdminOMod ? `<div class="ms-2">
                        <button class="btn btn-sm btn-outline-danger btn-delete-review" data-id="${reseña.id_reseña}" title="Eliminar Reseña">
                        <i class="fas fa-trash-alt"></i>
                        </button>
                        </div>` : ''
                    }
                </div>
            </div>
        </div>`;

        listView.append(listHTML);
    });

    // El manejador de 'btn-reply' ahora usa data-id
    $('.btn-reply').off('click').on('click', function (e) {
        e.preventDefault();
        e.stopPropagation();

        const cardBody = $(this).closest('.card-body');
        const idReseña = $(this).data('id');

        $('.reply-box-container').remove();

        const replyFormHTML = `
            <div class="reply-box-container">
                <form class="reply-form" data-id="${idReseña}"> 
                    <div class="mb-2">
                        <textarea class="form-control form-control-sm" rows="2" placeholder="Escribe tu respuesta..." required></textarea>
                    </div>
                    <button type="submit" class="btn btn-primary btn-sm">Publicar</button>
                    <button type="button" class="btn btn-secondary btn-sm btn-cancel-reply">Cancelar</button>
                </form>
            </div>
        `;

        cardBody.append(replyFormHTML);
    });
}


// Cancelar respuesta
$(document).on('click', '.btn-cancel-reply', function () {
    $(this).closest('.reply-box-container').remove();
});


$(document).on('submit', '.reply-form', function (e) {
    e.preventDefault();

    // Verifica si hay un usuario logueado
    const usuarioLogueado = JSON.parse(sessionStorage.getItem('usuarioLogueado'));

    const idUsuario = usuarioLogueado ? usuarioLogueado.id : null;

    const idReseña = $(this).data('id');
    const respuestaTexto = $(this).find('textarea').val();

    // Fetch para enviar al nuevo endpoint
    fetch('http://localhost:3000/api/replies?t=' + new Date().getTime(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_reseña: idReseña, texto: respuestaTexto })
    })
        .then(response => {
            if (!response.ok) throw new Error('Error al enviar respuesta');
            return response.json();
        })
        .then(data => {
            // Recarga para mostrar nueva reseña
            cargarYMostrarReseñas();
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Error al enviar respuesta');
        });
});


// Botón de like
$(document).on('click', '.btn-like', function (e) {
    e.stopPropagation();
    const idReseña = $(this).data('id');
    const boton = $(this);

    fetch('http://localhost:3000/api/reviews/' + idReseña + '/like?t=' + new Date().getTime(), {
        method: 'POST'
    })
        .then(response => {
            if (!response.ok) throw new Error('Error al dar like');
            return response.json();
        })
        .then(data => {
            // 'data.likes' contiene el nuevo conteo de likes desde el servidor
            boton.find('span').text(data.likes);
            boton.prop('disabled', true).addClass('btn-success');
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Error al procesar el like');
        });
});


$('#reviewDetailModal').on('show.bs.modal', function (event) {
    const triggerElement = $(event.relatedTarget);
    const idReseña = triggerElement.data('id');


    const reseña = reseñasCargadas.find(r => r.id_reseña == idReseña);


    if (reseña) {


        const valoresCalificaciones = Object.values(reseña.calificaciones).filter(v => v !== null).map(Number);
        const suma = valoresCalificaciones.reduce((acc, val) => acc + val, 0);
        const promedio = valoresCalificaciones.length > 0 ? (suma / valoresCalificaciones.length) : 0;
        const estrellasHTML = generarEstrellas(promedio);

        let respuestasHTML = '<h6>Respuestas</h6><hr>';
        if (reseña.respuestas && reseña.respuestas.length > 0) {
            reseña.respuestas.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
            reseña.respuestas.forEach(r => {
                respuestasHTML += `
                    <div class="ps-3 border-start mb-2">
                        <p class="mb-1"><strong>${r.autor || 'Anónimo'}:</strong> ${r.texto}</p>
                        <small class="text-muted">${new Date(r.fecha).toLocaleString()}</small>
                    </div>
                `;
            });
        } else {
            respuestasHTML += '<p class="text-muted">No hay respuestas aún.</p>';
        }

        const modalTitle = $(this).find('#modal-profesor-nombre');
        const modalBody = $(this).find('#modal-review-body');

        modalTitle.text(reseña.nombre_completo);
        modalBody.html(`
            <h6 class="card-subtitle mb-1 text-muted">${reseña.facultad}</h6>
            <p class="text-secondary mb-2"><strong>Materia:</strong> ${reseña.nombre_materia || 'No especificada'}</p>
            <div class="mb-2">
                ${estrellasHTML}
                <span class"ms-2 fw-bold">${promedio.toFixed(1)}</span>
            </div>
            <hr>
            <p><strong>Comentario Completo:</strong></p>
            <p>"${reseña.comentario}"</p>
            <br>
            ${respuestasHTML}
        `);
    }
});


function generarEstrellas(puntuacion) {
    let estrellasHTML = '';
    const puntuacionRedondeada = Math.round((puntuacion || 0) * 2) / 2;
    for (let i = 1; i <= 5; i++) {
        if (i <= puntuacionRedondeada) estrellasHTML += '<i class="fas fa-star text-warning"></i>';
        else if (i - 0.5 === puntuacionRedondeada) estrellasHTML += '<i class="fas fa-star-half-alt text-warning"></i>';
        else estrellasHTML += '<i class="far fa-star text-warning"></i>';
    }
    return estrellasHTML;
}

// Redireccionamiento a la página o perfil de cada profesor desde la opción de modo de vista compacto
$(document).on('click', '.profesor-link', function (e) {
    e.stopPropagation();
    const profesorId = $(this).data('profesor-id');
    if (profesorId) {
        // Redirige a la página del perfil
        window.location.href = `profesor.html?id=${profesorId}`;
    }
});

// Eliminar reseñas
$(document).on('click', '.btn-delete-review', function(e) {
    e.preventDefault(); 
    e.stopPropagation(); 

    const reseñaId = $(this).data('id'); 

    const cardElement = $(this).closest('.col-md-6, .list-group-item'); 

    // Confirmación
    if (confirm('¿Estás seguro de que quieres eliminar esta reseña? Esta acción no se puede deshacer.')) {

        fetch(`http://localhost:3000/api/reviews/${reseñaId}`, {
            method: 'DELETE'
        })
        .then(response => {
            if (!response.ok) {
                return response.json().then(err => { throw new Error(err.message || 'Error del servidor') });
            }
            return response.json(); 
        })
        .then(data => {
            alert(data.message); 

            cardElement.fadeOut(500, function() { $(this).remove(); }); 
        })
        .catch(error => {
            console.error('Error al eliminar reseña:', error);
            alert(`Error al eliminar: ${error.message}`); 
        });
    }
});