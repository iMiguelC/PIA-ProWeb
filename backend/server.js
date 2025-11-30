const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcrypt');

const app = express();
app.use(cors());
app.use(express.json());
const port = 3000;
const saltRounds = 10;

const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'root_300925',
    database: 'la_boveda_u'
};

// ENDPOINTS DE RESEÑAS 
// Endpoint para obtener todas las reseñas
// ENDPOINTS DE RESEÑAS

app.post('/api/reviews', async (req, res) => {
    const { nombreProfesor, facultad, materia, calificaciones, comentario } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        await connection.beginTransaction();

        // 1. Función para buscar o crear al profesor
        let [profesores] = await connection.execute('SELECT id_profesor FROM PROFESORES WHERE nombre_completo = ? AND facultad = ?', [nombreProfesor, facultad]);
        let profesorId = profesores[0]?.id_profesor;

        if (!profesorId) {
            const [result] = await connection.execute('INSERT INTO PROFESORES (nombre_completo, facultad) VALUES (?, ?)', [nombreProfesor, facultad]);
            profesorId = result.insertId;
        }

        // 2. Busca o crea la Materia
        let [materias] = await connection.execute(
            'SELECT id_materia FROM materias WHERE nombre_materia = ? AND facultad = ?',
            [materia, facultad]
        );
        let materiaId = materias[0]?.id_materia;

        if (!materiaId) {
            // Función que crea la materia en caso de no existir para esa facultad
            const [result] = await connection.execute(
                'INSERT INTO materias (nombre_materia, facultad) VALUES (?, ?)',
                [materia, facultad]
            );
            materiaId = result.insertId;
        }

        // 3. Agrega la reseña usando materiaID
        const [reseñaResult] = await connection.execute(
            'INSERT INTO RESEÑAS (id_profesor, comentario, id_materia) VALUES (?, ?, ?)',
            [profesorId, comentario, materiaId]
        );
        const reseñaId = reseñaResult.insertId;

        // 4. Mapea y guarda las calificaciones
        const categoriasMap = {
            claridad: 1, dificultad: 2, ayuda: 3, puntual: 5,
            justa: 6, retro: 7, carisma: 8, respeto: 9, participacion: 10, sexy: 11
        };

        for (const [key, value] of Object.entries(calificaciones)) {
            if (value) {
                const categoriaId = categoriasMap[key];
                if (categoriaId) {
                    await connection.execute('INSERT INTO VALORACIONES (id_reseña, id_categoria, puntuacion) VALUES (?, ?, ?)', [reseñaId, categoriaId, value]);
                }
            }
        }

        await connection.commit();
        res.status(201).json({ message: 'Reseña guardada exitosamente' });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error al guardar la reseña:', error);
        res.status(500).json({ message: 'Error en el servidor al guardar la reseña' });
    } finally {
        if (connection) connection.end();
    }
});

app.get('/api/reviews-completas', async (req, res) => {
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);

        const [rows] = await connection.execute(`
            SELECT 
                r.id_reseña,
                r.comentario,
                m.nombre_materia,
                r.fecha_creacion,
                r.likes,
                p.nombre_completo,
                p.id_profesor,
                p.facultad,
                (SELECT COUNT(*) FROM RESPUESTAS resp WHERE resp.id_reseña = r.id_reseña) as total_respuestas,
                (SELECT JSON_ARRAYAGG(
                  JSON_OBJECT(
                    'texto', resp.texto, 
                    'fecha', resp.fecha_creacion, 
                    'autor', u.nombre_usuario
                 )
                ) 
                FROM RESPUESTAS resp 
                LEFT JOIN usuarios u ON resp.id_usuario = u.id_usuario
                WHERE resp.id_reseña = r.id_reseña) as respuestas,

                -- INICIO CORRECCIÓN: Usamos CASE para crear claves simples --
                JSON_OBJECTAGG(
                    CASE c.id_categoria
                        WHEN 1 THEN 'claridad'
                        WHEN 2 THEN 'dificultad'
                        WHEN 3 THEN 'ayuda'
                        WHEN 5 THEN 'puntual'
                        WHEN 6 THEN 'justa'
                        WHEN 7 THEN 'retro'
                        WHEN 8 THEN 'carisma'
                        WHEN 9 THEN 'respeto'
                        WHEN 10 THEN 'participacion'
                        WHEN 11 THEN 'sexy'
                        ELSE c.nombre_categoria -- Clave original si no coincide
                    END, 
                    v.puntuacion
                ) as calificaciones
                -- FIN CORRECCIÓN --

            FROM RESEÑAS r
            JOIN PROFESORES p ON r.id_profesor = p.id_profesor
            JOIN materias m ON r.id_materia = m.id_materia
            LEFT JOIN VALORACIONES v ON r.id_reseña = v.id_reseña -- JOIN necesario para JSON_OBJECTAGG
            LEFT JOIN categorias_valoracion c ON v.id_categoria = c.id_categoria -- JOIN necesario para JSON_OBJECTAGG
            GROUP BY r.id_reseña
            ORDER BY r.fecha_creacion DESC;
        `);

        res.json(rows);

    } catch (error) {
        console.error('Error al obtener reseñas completas:', error);
        res.status(500).json({ message: 'Error al obtener las reseñas' });
    } finally {
        if (connection) connection.end();
    }
});

// Endpoint que busca profesoeres por facultad
app.get('/api/profesores/buscar', async (req, res) => {
    const { nombre, facultad } = req.query;

    if (!nombre || nombre.length < 2 || !facultad || facultad === 'Selecciona una facultad...') {
        return res.json([]);
    }

    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);

        const query = 'SELECT id_profesor, nombre_completo FROM PROFESORES WHERE nombre_completo LIKE ? AND facultad = ? LIMIT 10';

        const [rows] = await connection.execute(query, [nombre + '%', facultad]);

        res.json(rows);

    } catch (error) {
        console.error('Error al buscar profesor:', error);
        res.status(500).json({ message: 'Error al buscar profesores' });
    } finally {
        if (connection) connection.end();
    }
});

// Endpoint para buscar materias
app.get('/api/materias/buscar', async (req, res) => {
    const { nombre, facultad } = req.query;

    if (!nombre || nombre.length < 3 || !facultad || facultad === 'Selecciona una facultad...') {
        return res.json([]);
    }

    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);

        const query = 'SELECT id_materia, nombre_materia FROM materias WHERE nombre_materia LIKE ? AND facultad = ? LIMIT 10';
        const [rows] = await connection.execute(query, [nombre + '%', facultad]);

        res.json(rows);

    } catch (error) {
        console.error('Error al buscar materia:', error);
        res.status(500).json({ message: 'Error al buscar materias' });
    } finally {
        if (connection) connection.end();
    }
});

// Endpoint para obtener el perfil de un profesor
app.get('/api/profesores/:id', async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);

        // 1. Muestra detalles del profesor
        const [profesorRows] = await connection.execute('SELECT * FROM PROFESORES WHERE id_profesor = ?', [id]);

        if (profesorRows.length === 0) {
            return res.status(404).json({ message: 'Profesor no encontrado' });
        }

        // 2. Obtener todas las reseñas de ESE profesor
        const [reseñasRows] = await connection.execute(`
            SELECT 
                r.id_reseña, r.comentario, m.nombre_materia, r.fecha_creacion, r.likes,
                p.nombre_completo, p.facultad,
                (SELECT COUNT(*) FROM RESPUESTAS resp WHERE resp.id_reseña = r.id_reseña) as total_respuestas,
                (SELECT JSON_ARRAYAGG(JSON_OBJECT('texto', resp.texto, 'fecha', resp.fecha_creacion)) FROM RESPUESTAS resp WHERE resp.id_reseña = r.id_reseña) as respuestas,
                JSON_OBJECTAGG(c.nombre_categoria, v.puntuacion) as calificaciones
            FROM RESEÑAS r
            JOIN PROFESORES p ON r.id_profesor = p.id_profesor
            JOIN materias m ON r.id_materia = m.id_materia
            LEFT JOIN VALORACIONES v ON r.id_reseña = v.id_reseña
            LEFT JOIN categorias_valoracion c ON v.id_categoria = c.id_categoria
            WHERE r.id_profesor = ?
            GROUP BY r.id_reseña
            ORDER BY r.fecha_creacion DESC;
        `, [id]);

        // 3. Devolver todo junto
        res.json({
            detalles: profesorRows[0],
            reseñas: reseñasRows
        });

    } catch (error) {
        console.error('Error al obtener perfil de profesor:', error);
        res.status(500).json({ message: 'Error al obtener perfil' });
    } finally {
        if (connection) connection.end();
    }
});

// --- ENDPOINTS DE USUARIOS

// Endpoint para REGISTRAR un nuevo usuario
app.post('/api/register', async (req, res) => {
    const { nombre_usuario, contraseña } = req.body;
    let connection;
    try {
        const hash = await bcrypt.hash(contraseña, saltRounds);
        connection = await mysql.createConnection(dbConfig);
        await connection.execute(
            'INSERT INTO USUARIOS (nombre_usuario, contraseña_hash) VALUES (?, ?)',
            [nombre_usuario, hash]
        );
        res.status(201).json({ message: 'Usuario registrado exitosamente.' });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            res.status(409).json({ message: 'Ese nombre de usuario ya está en uso.' });
        } else {
            console.error('Error en el registro:', error);
            res.status(500).json({ message: 'Error en el servidor al registrar el usuario.' });
        }
    } finally {
        if (connection) connection.end();
    }
});

// Endpoint para INICIAR SESIÓN 
app.post('/api/login', async (req, res) => {
    const { nombre_usuario, contraseña } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);
        const [users] = await connection.execute('SELECT * FROM USUARIOS WHERE nombre_usuario = ?', [nombre_usuario]);

        if (users.length === 0) {
            return res.status(401).json({ message: 'Usuario o contraseña incorrectos.' });
        }

        const user = users[0];
        const match = await bcrypt.compare(contraseña, user.contraseña_hash);

        if (match) {
            res.json({ message: 'Login exitoso', usuario: { id: user.id_usuario, nombre: user.nombre_usuario, rol: user.rol } });
        } else {
            res.status(401).json({ message: 'Usuario o contraseña incorrectos.' });
        }
    } catch (error) {
        console.error('Error en el login:', error);
        res.status(500).json({ message: 'Error en el servidor al intentar iniciar sesión.' });
    } finally {
        if (connection) connection.end();
    }
});

// Endpoint para likear una reseña
app.post('/api/reviews/:id/like', async (req, res) => {
    const { id } = req.params;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);

        // Actualización de la reseña
        await connection.execute(
            'UPDATE RESEÑAS SET likes = likes + 1 WHERE id_reseña = ?',
            [id]
        );

        // Devuelve el nuevo conteo de likes
        const [rows] = await connection.execute('SELECT likes FROM RESEÑAS WHERE id_reseña = ?', [id]);
        res.json({ likes: rows[0].likes });

    } catch (error) {
        console.error('Error al dar like:', error);
        res.status(500).json({ message: 'Error en el servidor al dar like' });
    } finally {
        if (connection) connection.end();
    }
});

// Endpoint para agregar respuestas
app.post('/api/replies', async (req, res) => {
    const { id_reseña, texto } = req.body;
    let connection;
    try {
        connection = await mysql.createConnection(dbConfig);

        // Inserta nueva reseña en tabla respuestas
        await connection.execute(
            'INSERT INTO RESPUESTAS (id_reseña, texto) VALUES (?, ?)',
            [id_reseña, texto]
        );

        res.status(201).json({ message: 'Respuesta guardada' });

    } catch (error) {
        console.error('Error al guardar respuesta:', error);
        res.status(500).json({ message: 'Error en el servidor al guardar respuesta' });
    } finally {
        if (connection) connection.end();
    }
});

// Endpoint para eliminar reseñas
app.delete('/api/reviews/:id', async (req, res) => {
    const { id } = req.params; 
    let connection;

    try {
        connection = await mysql.createConnection(dbConfig);

        const [result] = await connection.execute(
            'DELETE FROM RESEÑAS WHERE id_reseña = ?',
            [id]
        );

        // Verificación
        if (result.affectedRows > 0) {
            res.json({ message: 'Reseña eliminada exitosamente.' });
        } else {
            res.status(404).json({ message: 'Reseña no encontrada.' });
        }

    } catch (error) {
        // Posibles otros errores como el de conexión
        console.error('Error al eliminar reseña:', error);
        res.status(500).json({ message: 'Error en el servidor al eliminar la reseña.' });
    } finally {
        if (connection) connection.end();
    }
});

app.listen(port, () => {
    console.log(`Servidor corriendo en http://localhost:${port}`);
});