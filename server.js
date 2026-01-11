import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { saveMember, getMembers } from './db.js';
import xlsx from 'xlsx';

const PORT = process.env.PORT || 3000;

const server = http.createServer(async (req, res) => {
    const url = req.url;
    const method = req.method;

    // 1. Serve HTML Form
    if (url === '/' && method === 'GET') {
        const html = await fs.readFile('./index.html');
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(html);
    }

    // 2. Serve Images
    else if (url.startsWith('/images/')) {
        try {
            const filePath = `.${url}`;
            const image = await fs.readFile(filePath);
            res.writeHead(200, { 'Content-Type': 'image/jpeg' });
            res.end(image);
        } catch { res.writeHead(404); res.end(); }
    }

    // 3. Handle Form Submission
    else if (url === '/api/submit' && method === 'POST') {
        let body = '';
        req.on('data', chunk => { body += chunk.toString(); });
        req.on('end', async () => {
            const params = new URLSearchParams(body);
            const newcomer = {
                surname: params.get('surname'),
                firstname: params.get('firstname'),
                phone: params.get('phonenumber'),
                email: params.get('email'),
                address: params.get('address'),
                birthday: `${params.get('birthMonth')} ${params.get('birthDay')}`,
                experience: params.get('experience') || 'N/A',
                willComeAgain: params.get('willComeAgain') || 'No',
                department: params.get('department') || 'None',
                dateRegistered: new Date().toLocaleString('en-GB', { timeZone: 'Africa/Lagos' })
            };
            await saveMember(newcomer);
            res.writeHead(200, { 'Content-Type': 'text/html' });
            res.end(`
                <script src="https://cdn.tailwindcss.com"></script>
                <body class="bg-green-50 min-h-screen flex items-center justify-center p-4 text-center">
                    <div class="bg-white p-8 rounded-3xl shadow-xl border border-green-200 max-w-sm w-full">
                        <div class="text-6xl mb-4">✅</div>
                        <h1 class="text-2xl font-bold text-gray-800">Submitted!</h1>
                        <p class="text-gray-600 mt-2">Thanks for joining us today.</p>
                        <a href="/" class="mt-6 inline-block bg-green-600 text-white px-8 py-2 rounded-xl font-bold">Done</a>
                    </div>
                </body>
            `);
        });
    }

    // 4. THE INTEGRATED DASHBOARD
    else if (url === '/admin/dashboard' && method === 'GET') {
        const members = await getMembers();
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
            <script src="https://cdn.tailwindcss.com"></script>
            <body class="bg-gray-50 min-h-screen p-4 md:p-12 font-sans">
                <div class="max-w-5xl mx-auto">
                    <header class="flex flex-col md:flex-row justify-between items-center mb-10 gap-4">
                        <div>
                            <h1 class="text-3xl font-black text-gray-900">Worship Gathering</h1>
                            <p class="text-gray-500 font-medium">Newcomer Management Dashboard</p>
                        </div>
                        <a href="/admin/export" class="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-2xl shadow-lg shadow-green-200 transition-all font-bold flex items-center gap-2">
                            <span>📊</span> Download Professional Excel
                        </a>
                    </header>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                        <div class="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm">
                            <p class="text-gray-400 text-xs uppercase font-bold tracking-widest mb-1">Total Souls</p>
                            <p class="text-4xl font-black text-green-600">${members.length}</p>
                        </div>
                    </div>

                    <div class="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                        <table class="w-full text-left">
                            <thead class="bg-gray-50 text-gray-600 text-sm uppercase">
                                <tr>
                                    <th class="p-5">Name</th>
                                    <th class="p-5">Phone</th>
                                    <th class="p-5 hidden md:table-cell">Dept. Interest</th>
                                    <th class="p-5 text-right">Date</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-50">
                                ${members.length === 0 ? 
                                    `<tr><td colspan="4" class="p-20 text-center text-gray-400 font-medium">No registrations yet. Spread the QR code!</td></tr>` : 
                                    members.map(m => `
                                    <tr class="hover:bg-gray-50 transition-colors">
                                        <td class="p-5 font-bold text-gray-800">${m.surname} ${m.firstname}</td>
                                        <td class="p-5 text-gray-600">${m.phone}</td>
                                        <td class="p-5 hidden md:table-cell"><span class="bg-green-50 text-green-700 px-3 py-1 rounded-full text-xs font-bold">${m.department}</span></td>
                                        <td class="p-5 text-right text-gray-400 text-xs">${m.dateRegistered.split(',')[0]}</td>
                                    </tr>`).join('')
                                }
                            </tbody>
                        </table>
                    </div>
                </div>
            </body>
        `);
    }

    // 5. HIDDEN EXCEL LOGIC (Called by the Dashboard button)
    else if (url === '/admin/export' && method === 'GET') {
        const members = await getMembers();
        
        if (members.length === 0) {
            res.writeHead(200, { 'Content-Type': 'text/html' });
            return res.end("<script>alert('No data to export yet!'); window.location.href='/admin/dashboard';</script>");
        }

        const formatted = members.map(m => ({
            "Registration Date": m.dateRegistered,
            "Surname": m.surname,
            "First Name": m.firstname,
            "Phone": m.phone,
            "Email": m.email,
            "Home Address": m.address,
            "Birthday": m.birthday,
            "Feedback": m.experience,
            "Will Return?": m.willComeAgain,
            "Department": m.department
        }));

        const worksheet = xlsx.utils.json_to_sheet(formatted);
        worksheet['!cols'] = [{ wch: 20 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 25 }, { wch: 30 }, { wch: 15 }, { wch: 40 }, { wch: 12 }, { wch: 20 }];

        const workbook = xlsx.utils.book_new();
        xlsx.utils.book_append_sheet(workbook, worksheet, "WML Newcomers");
        const buffer = xlsx.write(workbook, { type: 'buffer', bookType: 'xlsx' });

        res.writeHead(200, {
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': 'attachment; filename=WML_Report.xlsx'
        });
        res.end(buffer);
    }

    else { res.writeHead(404); res.end("Not Found"); }
});

server.listen(PORT, () => console.log(`🚀 Live at http://localhost:${PORT}`));