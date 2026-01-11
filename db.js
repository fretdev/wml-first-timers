import fs from 'node:fs/promises';

const DB_PATH = './members.json';

// This function saves a single newcomer to our JSON file
export async function saveMember(member) {
    let members = [];
    try {
        const data = await fs.readFile(DB_PATH, 'utf-8');
        members = JSON.parse(data);
    } catch (e) {
        // If file doesn't exist, we start with an empty array
    }

    members.push(member);
    await fs.writeFile(DB_PATH, JSON.stringify(members, null, 2));
}

// This function reads the file and returns all newcomers
export async function getMembers() {
    try {
        const data = await fs.readFile(DB_PATH, 'utf-8');
        return JSON.parse(data);
    } catch (e) {
        return [];
    }
}