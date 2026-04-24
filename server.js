const express = require('express');
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const PASTA_DOWNLOAD = path.join(__dirname, "musicas_baixadas");
if (!fs.existsSync(PASTA_DOWNLOAD)) {
    fs.mkdirSync(PASTA_DOWNLOAD);
}

const YTDLP_ARGS = [
    '--no-check-certificates',
    '--geo-bypass',
    '--extractor-args', 'youtube:player_client=android,web',
    '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
];

// Rota principal (HTML)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// API de busca
app.post('/api/search', (req, res) => {
    const { query } = req.body;
    if (!query) return res.status(400).json({ error: "Busca vazia" });

    const searchCmd = ['yt-dlp', ...YTDLP_ARGS, '--quiet', '--no-playlist', '--flat-playlist', '--dump-json', `ytsearch5:${query}`];
    
    try {
        const result = spawnSync('yt-dlp', searchCmd.slice(1), { encoding: 'utf8' });
        const lines = result.stdout.trim().split('\n').filter(l => l.trim() !== "");
        const videos = lines.map(line => {
            const v = JSON.parse(line);
            return {
                id: v.id,
                title: v.title,
                thumbnail: `https://img.youtube.com/vi/${v.id}/mqdefault.jpg`,
                duration: v.duration ? `${Math.floor(v.duration / 60)}:${(v.duration % 60).toString().padStart(2, '0')}` : "N/A"
            };
        });
        res.json(videos);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// Rota para Download/Play
app.get('/download/:id', (req, res) => {
    const vid = req.params.id;
    const title = req.query.title || vid;
    const cleanTitle = title.replace(/[/\\?%*:|"<>]/g, '-');
    const filepath = path.join(PASTA_DOWNLOAD, `${vid}.mp3`);

    if (!fs.existsSync(filepath)) {
        const downloadCmd = ['yt-dlp', ...YTDLP_ARGS, '--extract-audio', '--audio-format', 'mp3', '--audio-quality', '0', '--output', filepath, `https://www.youtube.com/watch?v=${vid}`];
        spawnSync('yt-dlp', downloadCmd.slice(1));
    }

    res.download(filepath, `${cleanTitle}.mp3`);
});

app.listen(PORT, () => console.log(`Servidor rodando na porta ${PORT}`));
