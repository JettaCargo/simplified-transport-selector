const { expect } = require('chai')
const { execFileSync } = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const REPOSITORY_ROOT = path.join(__dirname, '../../..')
const RESOLVE_NPM_TOKEN = path.join(REPOSITORY_ROOT, 'scripts/ci_resolve_npm_token.sh')

/**
 * @returns {string} empty directory
 */
function empty_directory()
{
    return fs.mkdtempSync(path.join(os.tmpdir(), 'ci-resolve-npm-'))
}

describe('ci resolve npm token', function ()
{
    it('prefers NPM_READ_TOKEN over NPM_TOKEN for install-only GATs', function ()
    {
        const directory = empty_directory()
        const token = execFileSync(RESOLVE_NPM_TOKEN, {
            cwd: directory,
            env: {
                PATH: process.env.PATH,
                NPM_READ_TOKEN: 'read-only-token',
                NPM_TOKEN: 'legacy-or-publish-token',
            },
            encoding: 'utf8',
        }).trim()
        expect(token).to.equal('read-only-token')
        fs.rmSync(directory, { recursive: true })
    })

    it('falls back to NPM_TOKEN when NPM_READ_TOKEN is unset', function ()
    {
        const directory = empty_directory()
        const token = execFileSync(RESOLVE_NPM_TOKEN, {
            cwd: directory,
            env: {
                PATH: process.env.PATH,
                NPM_TOKEN: 'fallback-token',
            },
            encoding: 'utf8',
        }).trim()
        expect(token).to.equal('fallback-token')
        fs.rmSync(directory, { recursive: true })
    })

    it('refuses when no env token and AWS secret lookup is unavailable', function ()
    {
        const directory = empty_directory()
        expect(function ()
        {
            execFileSync(RESOLVE_NPM_TOKEN, {
                cwd: directory,
                env: {
                    PATH: process.env.PATH,
                    AWS_SECRET_NPM_READ_TOKEN: 'simplified-transport-selector/npm-read-token',
                    // Force AWS CLI miss without touching real credentials.
                    AWS_ACCESS_KEY_ID: 'AKIAINVALID',
                    AWS_SECRET_ACCESS_KEY: 'invalid',
                    AWS_DEFAULT_REGION: 'us-east-1',
                    AWS_EC2_METADATA_DISABLED: 'true',
                },
                stdio: 'pipe',
            })
        }).to.throw()
        fs.rmSync(directory, { recursive: true })
    })

    it('wires resolve before write-npmrc in verify and deploy jobs', function ()
    {
        const workflow = fs.readFileSync(
            path.join(REPOSITORY_ROOT, '.github/workflows/ci.yml'),
            'utf8',
        )
        expect(workflow).to.include('scripts/ci_resolve_npm_token.sh')
        expect(workflow).to.include('NPM_READ_TOKEN: ${{ secrets.NPM_READ_TOKEN }}')
        const resolve_at = workflow.indexOf('scripts/ci_resolve_npm_token.sh')
        const write_at = workflow.indexOf('scripts/ci_write_npmrc.sh')
        expect(resolve_at).to.be.greaterThan(-1)
        expect(write_at).to.be.greaterThan(resolve_at)
    })
})
