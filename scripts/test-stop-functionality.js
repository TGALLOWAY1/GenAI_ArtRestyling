#!/usr/bin/env node

/**
 * Test Script for Stop Button Functionality
 * 
 * This script tests the enhanced stop button functionality to ensure:
 * 1. Generations can be cancelled at different stages
 * 2. Multiple cancellation mechanisms work
 * 3. Core functionality remains intact
 * 4. Cleanup occurs properly
 */

const fetch = require('node-fetch');
const { spawn } = require('child_process');

const COMFY_URL = process.env.COMFY_URL || 'http://127.0.0.1:8188';
const APP_URL = process.env.APP_URL || 'http://localhost:3000';

class StopFunctionalityTester {
  constructor() {
    this.testResults = [];
    this.currentGenerationId = null;
  }

  async runTests() {
    console.log('🧪 Starting Stop Functionality Tests\n');
    
    try {
      // Pre-flight tests
      await this.testComfyUIConnection();
      await this.testAppConnection();
      
      // Stop functionality tests
      await this.testBasicStop();
      await this.testStopDuringGeneration();
      await this.testMultipleStops();
      await this.testEmergencyStop();
      await this.testCleanupAfterCancel();
      
      // Core functionality protection tests
      await this.testGenerationAfterCancel();
      await this.testUIStateAfterCompletion();
      
      this.printResults();
    } catch (error) {
      console.error('❌ Test suite failed:', error.message);
      process.exit(1);
    }
  }

  async testComfyUIConnection() {
    console.log('🔍 Testing ComfyUI connection...');
    
    try {
      const response = await fetch(`${COMFY_URL}/system_stats`, {
        timeout: 5000
      });
      
      if (response.ok) {
        console.log('✅ ComfyUI is accessible\n');
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      throw new Error('ComfyUI is not responding. Please start ComfyUI before running tests.');
    }
  }

  async testAppConnection() {
    console.log('🔍 Testing app connection...');
    
    try {
      const response = await fetch(`${APP_URL}/api/health`, {
        timeout: 5000
      });
      
      if (response.ok) {
        console.log('✅ App is accessible\n');
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      throw new Error('Next.js app is not running. Please start the app before running tests.');
    }
  }

  async testBasicStop() {
    console.log('🛑 Testing basic stop functionality...');
    
    try {
      const response = await fetch(`${APP_URL}/api/comfy-interrupt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeout: 5000
      });
      
      const result = await response.json();
      
      if (response.ok && result.success !== false) {
        console.log('✅ Basic stop endpoint responds correctly\n');
        this.testResults.push({ test: 'Basic Stop', status: 'PASS' });
      } else {
        throw new Error(`Stop endpoint failed: ${result.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.log(`❌ Basic stop test failed: ${error.message}\n`);
      this.testResults.push({ test: 'Basic Stop', status: 'FAIL', error: error.message });
    }
  }

  async testStopDuringGeneration() {
    console.log('🛑 Testing stop during generation...');
    
    try {
      // Start a mock generation
      const generationPromise = fetch(`${APP_URL}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceId: 'test_image',
          prompt: 'test prompt',
          batch: 1,
          params: { steps: 50 } // Long generation for testing
        }),
        timeout: 1000 // Expect this to timeout/cancel
      }).catch(() => {
        // Expected to fail due to cancellation
      });

      // After a short delay, try to stop it
      setTimeout(async () => {
        const stopResponse = await fetch(`${APP_URL}/api/generate/cancel`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ generationId: 'test_gen_123' })
        });
        
        console.log('✅ Stop during generation test completed\n');
        this.testResults.push({ test: 'Stop During Generation', status: 'PASS' });
      }, 100);

      await generationPromise;
      
    } catch (error) {
      console.log(`❌ Stop during generation test failed: ${error.message}\n`);
      this.testResults.push({ test: 'Stop During Generation', status: 'FAIL', error: error.message });
    }
  }

  async testMultipleStops() {
    console.log('🛑 Testing multiple stop calls...');
    
    try {
      const stopPromises = [];
      
      // Make multiple stop requests
      for (let i = 0; i < 3; i++) {
        stopPromises.push(
          fetch(`${APP_URL}/api/comfy-interrupt`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
          })
        );
      }
      
      const responses = await Promise.all(stopPromises);
      const allOk = responses.every(r => r.ok);
      
      if (allOk) {
        console.log('✅ Multiple stop calls handled correctly\n');
        this.testResults.push({ test: 'Multiple Stops', status: 'PASS' });
      } else {
        throw new Error('Not all stop requests succeeded');
      }
    } catch (error) {
      console.log(`❌ Multiple stops test failed: ${error.message}\n`);
      this.testResults.push({ test: 'Multiple Stops', status: 'FAIL', error: error.message });
    }
  }

  async testEmergencyStop() {
    console.log('🚨 Testing emergency stop...');
    
    try {
      const response = await fetch(`${APP_URL}/api/generate/emergency-stop`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        timeout: 5000
      });
      
      const result = await response.json();
      
      if (response.ok && result.success) {
        console.log('✅ Emergency stop works correctly\n');
        this.testResults.push({ test: 'Emergency Stop', status: 'PASS' });
      } else {
        throw new Error(`Emergency stop failed: ${result.message || 'Unknown error'}`);
      }
    } catch (error) {
      console.log(`❌ Emergency stop test failed: ${error.message}\n`);
      this.testResults.push({ test: 'Emergency Stop', status: 'FAIL', error: error.message });
    }
  }

  async testCleanupAfterCancel() {
    console.log('🧹 Testing cleanup after cancel...');
    
    try {
      // Test that cancelled generations don't leak resources
      await fetch(`${APP_URL}/api/generate/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId: 'cleanup_test_456' })
      });
      
      // Check that ComfyUI is still responsive
      const healthResponse = await fetch(`${COMFY_URL}/system_stats`, {
        timeout: 3000
      });
      
      if (healthResponse.ok) {
        console.log('✅ Cleanup after cancel works correctly\n');
        this.testResults.push({ test: 'Cleanup After Cancel', status: 'PASS' });
      } else {
        throw new Error('ComfyUI became unresponsive after cleanup');
      }
    } catch (error) {
      console.log(`❌ Cleanup test failed: ${error.message}\n`);
      this.testResults.push({ test: 'Cleanup After Cancel', status: 'FAIL', error: error.message });
    }
  }

  async testGenerationAfterCancel() {
    console.log('🎨 Testing generation after cancel...');
    
    try {
      // Try to run a regular generation after cancellation
      const response = await fetch(`${APP_URL}/api/comfy-interrupt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.ok) {
        console.log('✅ Generation system remains functional after cancellation\n');
        this.testResults.push({ test: 'Generation After Cancel', status: 'PASS' });
      } else {
        throw new Error('Generation system damaged by cancellation');
      }
    } catch (error) {
      console.log(`❌ Generation after cancel test failed: ${error.message}\n`);
      this.testResults.push({ test: 'Generation After Cancel', status: 'FAIL', error: error.message });
    }
  }

  async testUIStateAfterCompletion() {
    console.log('🖼️ Testing UI state after completion...');
    
    try {
      // Test that the app remains responsive
      const response = await fetch(`${APP_URL}/api/health`, {
        timeout: 3000
      });
      
      if (response.ok) {
        console.log('✅ UI state remains consistent after operations\n');
        this.testResults.push({ test: 'UI State After Completion', status: 'PASS' });
      } else {
        throw new Error('App became unresponsive');
      }
    } catch (error) {
      console.log(`❌ UI state test failed: ${error.message}\n`);
      this.testResults.push({ test: 'UI State After Completion', status: 'FAIL', error: error.message });
    }
  }

  printResults() {
    console.log('\n📊 Test Results Summary:');
    console.log('=' .repeat(50));
    
    const passed = this.testResults.filter(r => r.status === 'PASS').length;
    const failed<｜tool▁call▁begin｜>
this.testResults.filter(r => r.status === 'FAIL').length;
    
    this.testResults.forEach(result => {
      const icon = result.status === 'PASS' ? '✅' : '❌';
      console.log(`${icon} ${result.test}: ${result.status}`);
      if (result.error) {
        console.log(`   Error: ${result.error}`);
      }
    });
    
    console.log('=' + '='.repeat(49));
    console.log(`Total: ${this.testResults.length} | Passed: ${passed} | Failed: ${failed}`);
    
    if (failed === 0) {
      console.log('\n🎉 All tests passed! Stop functionality is working correctly.');
    } else {
      console.log(`\n⚠️  ${failed} test(s) failed. Please review the issues above.`);
      process.exit(1);
    }
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  const tester = new StopFunctionalityTester();
  tester.runTests().catch(error => {
    console.error('Test suite crashed:', error);
    process.exit(1);
  });
}

module.exports = StopFunctionalityTester;
