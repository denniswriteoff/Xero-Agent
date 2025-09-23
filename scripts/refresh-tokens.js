#!/usr/bin/env node

/**
 * Token Refresh Script
 * 
 * This script can be run as a cron job to periodically refresh QBO tokens
 * that are about to expire.
 * 
 * Usage:
 *   node scripts/refresh-tokens.js
 * 
 * Environment variables required:
 *   - NEXT_PUBLIC_APP_URL: The base URL of your application
 *   - CRON_SECRET: Secret token for authenticating cron requests (optional)
 * 
 * Example cron job (runs every 5 minutes):
 *   */5 * * * * cd /path/to/your/app && node scripts/refresh-tokens.js
 */

const https = require('https');
const http = require('http');

async function refreshTokens() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const cronSecret = process.env.CRON_SECRET;
  
  if (!baseUrl) {
    console.error('ERROR: NEXT_PUBLIC_APP_URL environment variable is required');
    process.exit(1);
  }

  const url = new URL('/api/qbo/refresh-all', baseUrl);
  const isHttps = url.protocol === 'https:';
  const client = isHttps ? https : http;

  const options = {
    hostname: url.hostname,
    port: url.port || (isHttps ? 443 : 80),
    path: url.pathname,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cronSecret && { 'Authorization': `Bearer ${cronSecret}` }),
    },
  };

  return new Promise((resolve, reject) => {
    const req = client.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          
          if (res.statusCode >= 200 && res.statusCode < 300) {
            console.log(`✅ Token refresh completed successfully`);
            console.log(`📊 Summary: ${result.summary?.total || 0} tokens processed`);
            console.log(`✅ Successful: ${result.summary?.successful || 0}`);
            console.log(`❌ Failed: ${result.summary?.failed || 0}`);
            
            if (result.results && result.results.length > 0) {
              console.log('\n📋 Details:');
              result.results.forEach((r, i) => {
                const status = r.status === 'success' ? '✅' : '❌';
                console.log(`  ${status} RealmId: ${r.realmId}`);
                if (r.error) {
                  console.log(`      Error: ${r.error}`);
                }
              });
            }
            
            resolve(result);
          } else {
            console.error(`❌ HTTP ${res.statusCode}: ${result.error || 'Unknown error'}`);
            if (result.message) {
              console.error(`   Message: ${result.message}`);
            }
            reject(new Error(`HTTP ${res.statusCode}: ${result.error || 'Request failed'}`));
          }
        } catch (parseError) {
          console.error('❌ Failed to parse response:', parseError.message);
          console.error('Raw response:', data);
          reject(parseError);
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ Request failed:', error.message);
      reject(error);
    });

    req.setTimeout(30000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    req.end();
  });
}

async function checkTokenStatus() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const cronSecret = process.env.CRON_SECRET;

  const url = new URL('/api/qbo/refresh-all', baseUrl);
  const isHttps = url.protocol === 'https:';
  const client = isHttps ? https : http;

  const options = {
    hostname: url.hostname,
    port: url.port || (isHttps ? 443 : 80),
    path: url.pathname,
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(cronSecret && { 'Authorization': `Bearer ${cronSecret}` }),
    },
  };

  return new Promise((resolve, reject) => {
    const req = client.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          
          if (res.statusCode >= 200 && res.statusCode < 300) {
            console.log(`📊 Token Status Check:`);
            console.log(`   Total tokens: ${result.summary?.total || 0}`);
            console.log(`   Expiring soon (< 10 min): ${result.summary?.expiringSoon || 0}`);
            console.log(`   Expiring in hour: ${result.summary?.expiringInHour || 0}`);
            
            if (result.expiringTokens && result.expiringTokens.length > 0) {
              console.log('\n⏰ Tokens expiring soon:');
              result.expiringTokens.forEach((token) => {
                const urgency = token.minutesUntilExpiry <= 10 ? '🚨' : '⚠️';
                console.log(`   ${urgency} RealmId: ${token.realmId} - expires in ${token.minutesUntilExpiry} minutes`);
              });
            }
            
            resolve(result);
          } else {
            console.error(`❌ HTTP ${res.statusCode}: ${result.error || 'Unknown error'}`);
            reject(new Error(`HTTP ${res.statusCode}: ${result.error || 'Request failed'}`));
          }
        } catch (parseError) {
          console.error('❌ Failed to parse response:', parseError.message);
          reject(parseError);
        }
      });
    });

    req.on('error', (error) => {
      console.error('❌ Request failed:', error.message);
      reject(error);
    });

    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    req.end();
  });
}

async function main() {
  const command = process.argv[2];
  
  console.log(`🔄 QBO Token Refresh Script - ${new Date().toISOString()}`);
  
  try {
    if (command === 'check' || command === 'status') {
      await checkTokenStatus();
    } else {
      // Default action: refresh tokens
      await refreshTokens();
    }
    
    console.log('✅ Script completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Script failed:', error.message);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

module.exports = { refreshTokens, checkTokenStatus };
