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
        stage('SonarQube Analysis') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withSonarQubeEnv('SonarQube') {
                        sh """
                            "${scannerHome}/bin/sonar-scanner" \
                            -Dsonar.projectKey=Desk_Dine \
                            -Dsonar.projectName=Desk_Dine \
                            -Dsonar.sources=.
                        """
                    }
                }
            }
        }
    }
}
