import { describe, it, expect } from 'vitest'
import { 
  validateMetadata, 
  isValidPriority, 
  isValidProgress, 
  isValidArray,
  hasValidationWarnings,
  formatValidationWarnings
} from '../src/validators'
import type { MetadataBlock } from '../src/interfaces'

describe('Validators', () => {
  describe('isValidPriority', () => {
    it('should accept valid priority values', () => {
      expect(isValidPriority('high')).toBe(true)
      expect(isValidPriority('medium')).toBe(true)
      expect(isValidPriority('low')).toBe(true)
    })

    it('should reject invalid priority values', () => {
      expect(isValidPriority('urgent')).toBe(false)
      expect(isValidPriority('HIGH')).toBe(false)
      expect(isValidPriority('')).toBe(false)
      expect(isValidPriority(null)).toBe(false)
      expect(isValidPriority(undefined)).toBe(false)
      expect(isValidPriority(123)).toBe(false)
    })
  })

  describe('isValidProgress', () => {
    it('should accept valid progress values', () => {
      expect(isValidProgress(0)).toBe(true)
      expect(isValidProgress(50)).toBe(true)
      expect(isValidProgress(100)).toBe(true)
    })

    it('should reject invalid progress values', () => {
      expect(isValidProgress(-1)).toBe(false)
      expect(isValidProgress(101)).toBe(false)
      expect(isValidProgress(50.5)).toBe(false)
      expect(isValidProgress('50')).toBe(false)
      expect(isValidProgress(NaN)).toBe(false)
      expect(isValidProgress(null)).toBe(false)
      expect(isValidProgress(undefined)).toBe(false)
    })
  })

  describe('isValidArray', () => {
    it('should accept valid string arrays', () => {
      expect(isValidArray(['a', 'b', 'c'])).toBe(true)
      expect(isValidArray([])).toBe(true)
      expect(isValidArray(['single'])).toBe(true)
    })

    it('should reject invalid arrays', () => {
      expect(isValidArray([1, 2, 3])).toBe(false)
      expect(isValidArray(['a', 1, 'b'])).toBe(false)
      expect(isValidArray('not-an-array')).toBe(false)
      expect(isValidArray(null)).toBe(false)
      expect(isValidArray(undefined)).toBe(false)
    })
  })

  describe('validateMetadata', () => {
    it('should return no warnings for valid metadata', () => {
      const metadata: MetadataBlock = {
        id: 'test-id',
        priority: 'high',
        progress: 75,
        deps: ['dep1', 'dep2'],
        tests: ['test1.ts'],
        spec: 'Test specification',
        skills: ['typescript']
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(0)
    })

    it('should warn about invalid priority', () => {
      const metadata: MetadataBlock = {
        priority: 'urgent' as any
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('priority')
      expect(warnings[0]!.message).toContain('Invalid priority')
    })

    it('should warn about invalid progress', () => {
      const metadata: MetadataBlock = {
        progress: 150
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('progress')
      expect(warnings[0]!.message).toContain('Invalid progress')
    })

    it('should warn about progress below 0', () => {
      const metadata: MetadataBlock = {
        progress: -10
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('progress')
    })

    it('should warn about non-integer progress', () => {
      const metadata: MetadataBlock = {
        progress: 50.5
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('progress')
    })

    it('should warn about invalid deps array', () => {
      const metadata: MetadataBlock = {
        deps: [1, 2, 3] as any
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('deps')
    })

    it('should warn about invalid tests array', () => {
      const metadata: MetadataBlock = {
        tests: 'not-an-array' as any
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('tests')
    })

    it('should warn about invalid skills array', () => {
      const metadata: MetadataBlock = {
        skills: ['valid', 123, 'mixed'] as any
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('skills')
    })

    it('should warn about id with whitespace', () => {
      const metadata: MetadataBlock = {
        id: 'test id with spaces'
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('id')
      expect(warnings[0]!.message).toContain('kebab-case')
    })

    it('should warn about empty id', () => {
      const metadata: MetadataBlock = {
        id: ''
      }

      const warnings = validateMetadata(metadata)
      expect(warnings).toHaveLength(1)
      expect(warnings[0]!.field).toBe('id')
    })

    it('should return multiple warnings for multiple issues', () => {
      const metadata: MetadataBlock = {
        priority: 'invalid' as any,
        progress: 150,
        deps: [1, 2] as any
      }

      const warnings = validateMetadata(metadata)
      expect(warnings.length).toBeGreaterThanOrEqual(3)
    })

    it('should include location information when provided', () => {
      const metadata: MetadataBlock = {
        priority: 'invalid' as any
      }

      const location = {
        filePath: '/test/file.ts',
        lineNumber: 42
      }

      const warnings = validateMetadata(metadata, location)
      expect(warnings[0]!.location).toEqual(location)
    })
  })

  describe('hasValidationWarnings', () => {
    it('should return false for valid metadata', () => {
      const metadata: MetadataBlock = {
        priority: 'high',
        progress: 50
      }

      expect(hasValidationWarnings(metadata)).toBe(false)
    })

    it('should return true for invalid metadata', () => {
      const metadata: MetadataBlock = {
        priority: 'invalid' as any
      }

      expect(hasValidationWarnings(metadata)).toBe(true)
    })
  })

  describe('formatValidationWarnings', () => {
    it('should return empty string for no warnings', () => {
      const formatted = formatValidationWarnings([])
      expect(formatted).toBe('')
    })

    it('should format warnings with location', () => {
      const warnings = validateMetadata(
        { priority: 'invalid' as any },
        { filePath: '/test/file.ts', lineNumber: 10 }
      )

      const formatted = formatValidationWarnings(warnings)
      expect(formatted).toContain('/test/file.ts:10')
      expect(formatted).toContain('⚠️')
      expect(formatted).toContain('priority')
    })

    it('should format warnings without location', () => {
      const warnings = validateMetadata({ priority: 'invalid' as any })

      const formatted = formatValidationWarnings(warnings)
      expect(formatted).toContain('unknown location')
      expect(formatted).toContain('⚠️')
    })

    it('should include suggestions when available', () => {
      const warnings = validateMetadata({ priority: 'invalid' as any })

      const formatted = formatValidationWarnings(warnings)
      expect(formatted).toContain('Suggestion:')
    })

    it('should format multiple warnings', () => {
      const warnings = validateMetadata({
        priority: 'invalid' as any,
        progress: 150
      })

      const formatted = formatValidationWarnings(warnings)
      expect(formatted).toContain('priority')
      expect(formatted).toContain('progress')
    })
  })

  describe('kebab-case validation', () => {
    it('should accept valid kebab-case ids', () => {
      const validIds = [
        'user-auth',
        'api-v2',
        'database-connection',
        'test-123',
        'a',
        'my-long-kebab-case-id'
      ]

      for (const id of validIds) {
        const metadata: MetadataBlock = { id }
        const warnings = validateMetadata(metadata)
        expect(warnings).toHaveLength(0)
      }
    })

    it('should reject invalid kebab-case ids', () => {
      const invalidIds = [
        'UserAuth',           // camelCase
        'user_auth',          // snake_case
        'user auth',          // spaces
        'user-Auth',          // mixed case
        'user--auth',         // double hyphen
        '-user-auth',         // starts with hyphen
        'user-auth-',         // ends with hyphen
        'user@auth',          // special chars
        'user.auth',          // dots
      ]

      for (const id of invalidIds) {
        const metadata: MetadataBlock = { id }
        const warnings = validateMetadata(metadata)
        expect(warnings.length).toBeGreaterThan(0)
        expect(warnings[0]!.field).toBe('id')
        expect(warnings[0]!.message).toContain('kebab-case')
      }
    })
  })

  describe('validateCrossReferences', () => {
    it('should not warn when all deps references exist', () => {
      const blocks = [
        {
          metadata: { id: 'service-a', deps: ['service-b'] },
          filePath: '/test/a.ts',
          lineNumber: 1
        },
        {
          metadata: { id: 'service-b' },
          filePath: '/test/b.ts',
          lineNumber: 1
        }
      ]

      const { validateCrossReferences } = require('../src/validators')
      const warnings = validateCrossReferences(blocks)
      expect(warnings).toHaveLength(0)
    })

    it('should warn when deps reference does not exist', () => {
      const blocks = [
        {
          metadata: { id: 'service-a', deps: ['non-existent'] },
          filePath: '/test/a.ts',
          lineNumber: 1
        }
      ]

      const { validateCrossReferences } = require('../src/validators')
      const warnings = validateCrossReferences(blocks)
      expect(warnings.length).toBeGreaterThan(0)
      expect(warnings[0]!.field).toBe('deps')
      expect(warnings[0]!.value).toBe('non-existent')
      expect(warnings[0]!.message).toContain('not found')
    })

    it('should not warn when all tests references exist', () => {
      const blocks = [
        {
          metadata: { id: 'service-a', tests: ['test-a'] },
          filePath: '/test/a.ts',
          lineNumber: 1
        },
        {
          metadata: { id: 'test-a' },
          filePath: '/test/a.test.ts',
          lineNumber: 1
        }
      ]

      const { validateCrossReferences } = require('../src/validators')
      const warnings = validateCrossReferences(blocks)
      expect(warnings).toHaveLength(0)
    })

    it('should warn when tests reference does not exist', () => {
      const blocks = [
        {
          metadata: { id: 'service-a', tests: ['non-existent-test'] },
          filePath: '/test/a.ts',
          lineNumber: 1
        }
      ]

      const { validateCrossReferences } = require('../src/validators')
      const warnings = validateCrossReferences(blocks)
      expect(warnings.length).toBeGreaterThan(0)
      expect(warnings[0]!.field).toBe('tests')
      expect(warnings[0]!.value).toBe('non-existent-test')
      expect(warnings[0]!.message).toContain('not found')
    })

    it('should handle multiple broken references', () => {
      const blocks = [
        {
          metadata: { 
            id: 'service-a', 
            deps: ['missing-dep-1', 'missing-dep-2'],
            tests: ['missing-test']
          },
          filePath: '/test/a.ts',
          lineNumber: 1
        }
      ]

      const { validateCrossReferences } = require('../src/validators')
      const warnings = validateCrossReferences(blocks)
      expect(warnings.length).toBe(3)
    })

    it('should handle blocks without ids', () => {
      const blocks = [
        {
          metadata: { deps: ['some-dep'] },
          filePath: '/test/a.ts',
          lineNumber: 1
        }
      ]

      const { validateCrossReferences } = require('../src/validators')
      const warnings = validateCrossReferences(blocks)
      expect(warnings.length).toBeGreaterThan(0)
    })
  })
})
