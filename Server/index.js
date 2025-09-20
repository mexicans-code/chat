import express from "express";
import logger from "morgan";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { Server } from "socket.io";
import { createServer } from "http";

// ¡IMPORTANTE! Cargar variables de entorno PRIMERO
dotenv.config();

const port = process.env.PORT || 3000;

const app = express();
const server = createServer(app);

// Ahora las variables de entorno están disponibles
const supabase = createClient(
    process.env.SUPABASE_URL, 
    process.env.SUPABASE_ANON_KEY
);

const io = new Server(server, {
    connectionStateRecovery: {}
});

app.use(logger("dev"));

io.on("connection", async (socket) => {
    console.log("a user connected");

    try {
        const { data: messages, error } = await supabase
            .from('messages')
            .select('*')
            .order('created_at', { ascending: true })
            .limit(50);

        if (messages) {
            socket.emit("previous messages", messages);
        }
    } catch (error) {
        console.error("Error loading messages:", error);
    }

    socket.on("disconnect", () => {
        console.log("user disconnected");
    });

    socket.on("chat message", async (data) => {
        try {
            const { data: savedMessage, error } = await supabase
                .from('messages')
                .insert([{
                    user_name: data.username || 'Usuario',
                    content: data.message,
                    created_at: new Date().toISOString()
                }])
                .select()
                .single();

            if (error) {
                console.error("Error saving message:", error);
                return;
            }

            io.emit("chat message", savedMessage);
            
        } catch (error) {
            console.error("Error handling message:", error);
        }
    });
});

app.get("/", (req, res) => {
    res.sendFile(process.cwd() + "/client/index.html");
});

server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
    console.log(`Supabase URL: ${process.env.SUPABASE_URL}`);
    console.log(`Supabase connected: ${supabase ? '✓' : '✗'}`);
});