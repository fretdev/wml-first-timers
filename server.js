import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { saveMember, getMembers } from './db.js';
import xlsx from 'xlsx';

const PORT = 3000;

const server = http.createServer(async (req, res) => {
    const url = req.url;
    const method = req.method;

    // 1. ROUTE: Serve the HTML Form
    if (url === '/' && method === 'GET') {
        const html = await fs.readFile('./index.html');
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
    }

    // 2. ROUTE: Serve Images (So your logo.jpg actually works!)
    else if (url.startsWith('/images/')) {
        try {
            const filePath = `.${url}`; // Looks for ./images/logo.jpg
            const image = await fs.readFile(filePath);
            const ext = path.extname(url).toLowerCase();
            const contentType = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
            
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(image);
        } catch (err) {
            res.writeHead(404);
            res.end();
        }
    }

    // 3. ROUTE: Process the Form Submission
    else if (url === '/api/submit' && method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', async () => {
            const params = new URLSearchParams(body);
            
            // Link your HTML names to these JS keys
            const newcomer = {
                surname: params.get('surname'),
                firstname: params.get('firstname'),
                phone: params.get('phonenumber'),
                email: params.get('email'),
                address: params.get('address'),
                birthday: `${params.get('birthMonth')} ${params.get('birthDay')}`,
                experience: params.get('experience'),
                willComeAgain: params.get('willComeAgain') || 'No', // Checkbox
                department: params.get('department') || 'None',     // Radio buttons
                dateRegistered: new Date().toLocaleString()
            };

            await saveMember(newcomer);

            // Themed Success Page
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(`
                <script src="https://cdn.tailwindcss.com"></script>
                <body class="bg-green-50 min-h-screen flex items-center justify-center p-4">
                    <div class="max-w-md w-full bg-white rounded-3xl shadow-xl p-8 text-center border border-green-200">
                        <div class="text-green-500 text-6xl mb-4">✓</div>
                        <h1 class="text-2xl font-bold text-gray-800">Thank you, ${newcomer.firstname}!</h1>
                        <p class="text-gray-600 mt-2">Your details have been received. We look forward to seeing you again!</p>
                        <a href="/" class="inline-block mt-6 px-6 py-2 bg-green-600 text-white rounded-xl hover:bg-green-700 transition">Back to Form</a>
                    </div>
                </body>
            `);
        });
    }

    // 4. ROUTE: Export to Excel
    else if (url === '/admin/export' && method === 'GET') {
        const members = await getMembers();
        const worksheet = xlsx.utils.json_to_sheet(members);
        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, "WML_Newcomers");
        
        const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

        res.writeHead(200, {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': 'attachment; filename=Worship_Gathering_List.xlsx'
        });
        res.end(buffer);
    }

    else {
        res.writeHead(404);
        res.end("Not Found");
    }
});

server.listen(PORT, () => {
    console.log(`🚀 Server active at http://localhost:${PORT}`);
    console.log(`📊 Admin Export at http://localhost:${PORT}/admin/export`);
});