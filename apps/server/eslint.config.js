import config from '@nata-chatbot/config/eslint.config.js'
import { globalIgnores } from 'eslint/config'

config.push(globalIgnores(['/src/generated/**']))

export default config
