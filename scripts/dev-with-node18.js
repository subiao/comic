const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const https = require('https');

const NODEJS_DIR = path.join(__dirname, '..', 'nodejs-18');
const NODE_EXE = path.join(NODEJS_DIR, 'node.exe');
const NPM_CMD = path.join(NODEJS_DIR, 'npm.cmd');

async function downloadNodeJS() {
  const zipPath = path.join(__dirname, '..', 'nodejs-18.zip');
  const extractDir = path.join(__dirname, '..', 'nodejs-18-temp');

  console.log('Downloading Node.js 18...');

  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(zipPath);
    https.get('https://nodejs.org/dist/v18.19.0/node-v18.19.0-win-x64.zip', (response) => {
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        console.log('Download completed. Extracting...');

        // Use PowerShell to extract
        const { spawn } = require('child_process');
        const ps = spawn('powershell', [
          '-Command',
          `Expand-Archive -Path '${zipPath}' -DestinationPath '${extractDir}' -Force`
        ], { stdio: 'inherit' });

        ps.on('close', (code) => {
          if (code === 0 && fs.existsSync(extractDir)) {
            const extractedDir = path.join(extractDir, 'node-v18.19.0-win-x64');
            if (fs.existsSync(extractedDir)) {
              fs.renameSync(extractedDir, NODEJS_DIR);
              fs.rmdirSync(extractDir);
              fs.unlinkSync(zipPath);
              console.log('Node.js 18 ready!');
              resolve();
            } else {
              reject(new Error('Extraction failed - extracted directory not found'));
            }
          } else {
            reject(new Error('Extraction failed'));
          }
        });
      });
    }).on('error', reject);
  });
}

async function main() {
  try {
    // Check if Node.js 18 exists
    if (!fs.existsSync(NODE_EXE)) {
      await downloadNodeJS();
    }

    // Check again
    if (!fs.existsSync(NODE_EXE)) {
      console.error('Failed to setup Node.js 18');
      process.exit(1);
    }

    console.log('Starting development server with Node.js 18...');

    // Run npm run dev with Node.js 18
    const npm = spawn(NPM_CMD, ['run', 'dev'], {
      stdio: 'inherit',
      env: { ...process.env, PATH: `${NODEJS_DIR};${process.env.PATH}` }
    });

    npm.on('close', (code) => {
      process.exit(code);
    });

  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();


