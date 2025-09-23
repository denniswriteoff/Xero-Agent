export default function EULAPage() {
  return (
    <div className="min-h-screen bg-white text-black dark:bg-black dark:text-white">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="border border-gray-200 dark:border-white/10 rounded-xl p-8">
          <h1 className="text-3xl font-bold mb-8">End-User License Agreement (EULA)</h1>
          
          <div className="space-y-6 text-sm text-gray-700 dark:text-gray-300">
            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">1. Agreement to Terms</h2>
              <p>
                By downloading, installing, or using this QuickBooks integration application ("Software"), 
                you agree to be bound by the terms of this End-User License Agreement ("Agreement"). 
                If you do not agree to the terms of this Agreement, do not use the Software.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">2. License Grant</h2>
              <p>
                Subject to the terms of this Agreement, we grant you a limited, non-exclusive, 
                non-transferable license to use the Software for your personal or business purposes 
                in connection with QuickBooks data management and analysis.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">3. Restrictions</h2>
              <p>You may not:</p>
              <ul className="list-disc ml-6 mt-2 space-y-1">
                <li>Modify, adapt, alter, translate, or create derivative works of the Software</li>
                <li>Reverse engineer, disassemble, decompile, or otherwise attempt to derive the source code</li>
                <li>Remove, alter, or obscure any proprietary notices on the Software</li>
                <li>Use the Software for any illegal or unauthorized purpose</li>
                <li>Share your account credentials with third parties</li>
              </ul>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">4. Data and Privacy</h2>
              <p>
                The Software integrates with QuickBooks to access and process your financial data. 
                We are committed to protecting your privacy and handling your data responsibly. 
                Please review our Privacy Policy for detailed information about data collection, 
                use, and protection practices.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">5. QuickBooks Integration</h2>
              <p>
                This Software requires connection to QuickBooks Online through official APIs. 
                Your use of QuickBooks services is subject to Intuit's terms of service. 
                We are not affiliated with or endorsed by Intuit Inc.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">6. Disclaimer of Warranties</h2>
              <p>
                THE SOFTWARE IS PROVIDED "AS IS" WITHOUT WARRANTY OF ANY KIND. WE DISCLAIM ALL 
                WARRANTIES, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF 
                MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">7. Limitation of Liability</h2>
              <p>
                IN NO EVENT SHALL WE BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, 
                OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, DATA, OR USE, 
                ARISING OUT OF OR RELATING TO YOUR USE OF THE SOFTWARE.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">8. Termination</h2>
              <p>
                This Agreement is effective until terminated. We may terminate this Agreement at any time 
                if you fail to comply with its terms. Upon termination, you must cease all use of the 
                Software and destroy all copies in your possession.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">9. Updates and Changes</h2>
              <p>
                We reserve the right to update or modify this Agreement at any time. Continued use of 
                the Software after such changes constitutes acceptance of the modified Agreement.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-semibold text-black dark:text-white mb-3">10. Contact Information</h2>
              <p>
                If you have questions about this Agreement, please contact us through the 
                application's support channels.
              </p>
            </section>
          </div>

          <div className="mt-8 pt-6 border-t border-gray-200 dark:border-white/10">
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Last updated: {new Date().toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
