pipeline {
    agent any

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Verify Git Connection') {
            steps {
                sh 'git remote -v'
                sh 'git branch --show-current'
                sh 'ls -la'
            }
        }
    }
}
